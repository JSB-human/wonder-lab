import { audio, reduced, haptic, $, $$, clamp, rng, savePNG, fitCanvas, loop } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { makeBath } from './marble.js';
import { pair, css, fromRGB8, dE, lch, rgb8, inGamut } from './oklab.js';
const WL = window.WonderLab, board = $('#board'), LIMIT = 60;
const NAMES = Object.entries({ 딸기: 'c8344a', 벽돌: 'a94f3c', 살구: 'eda57e', 귤: 'e58736', 호박: 'd9953a', 겨자: 'c5a03a', 레몬: 'e2d157', 모래: 'cdb78d', 연두: 'a3c358', 풋사과: '8bb86a', 쑥: '74896a', 이끼: '6e7a42', 소나무: '3f6b50', 박하: '8fd0b2', 청자: '86b5a2', 옥: '4fa58d', 물: '8cc6d0', 바다: '2f86a0', 하늘: '7fb4de', 쪽: '2f5f94', 남: '37477f', 수국: '8b9bd8', 도라지: '7566b0', 라벤더: 'b3a2d6', 포도: '5d3d72', 자두: '823a5c', 진달래: 'd977a8', 벚꽃: 'edbccb', 장미: 'd05a74', 팥: '7c3f42', 밤: '74503c', 재: '9a9894', 조개: 'd8c9c2', 안개: 'b0bcc4' }).map(([n, x]) => [n, fromRGB8([0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)))]);
const nameOf = (c) => { const l = fromRGB8(c); return NAMES.reduce((m, q) => (dE(q[1], l) < dE(m[1], l) ? q : m))[0]; };
const SECT = ['분홍', '빨강과 주황', '노랑', '연두', '초록', '청록', '파랑', '보라'], C0 = 0; // 45도씩
const sector = (h) => ((Math.round((h - C0) / (Math.PI / 4)) % 8) + 8) % 8;
let best = Math.max(Number(localStorage.getItem('wl_color_best') || 0), WL?.load()?.['color-blind']?.best?.score || 0), G = null, view = null;
/* 도전 링크: ?beat=찾은 색 수, 한 번 틀리면 끝나는 방식이면 &mode=sudden. 예전 판의 ?goal= 은 난이도 기준이 달라 견주지 않는다 */
const query = new URLSearchParams(location.search), goal = /^[1-9]\d{0,2}$/.test(query.get('beat') || '') ? Number(query.get('beat')) : 0, goalSudden = goal > 0 && query.get('mode') === 'sudden';
let sudden = goalSudden;
const challengeUrl = () => { const u = new URL(location.pathname, location.origin); u.searchParams.set('beat', G.score); if (sudden) u.searchParams.set('mode', 'sudden'); return u.href; };
const smallest = () => { const d = G.log.filter((q) => q.ok && !q.hinted).map((q) => q.d); return d.length ? (Math.min(...d) * 100).toFixed(1) : ''; };

const wob = (v, k = .05) => v * (1 - k + Math.random() * k * 2), STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], hz = (n, f = 330) => f * 2 ** (STEP[Math.min(10, n)] / 12);
let lastTouch = 0;
const sfx = { // 물에 떨어지는 물감 방울과 사기 접시
  drop(n = 0, k = 1, pan = 0, late = 0) { const at = audio.now + late, f = wob(420 + n * 26, .1); audio.tone({ at, freq: f, slideTo: f * 2.5, dur: .075, gain: .15 * k, attack: .003, pan, send: .3 }); audio.tone({ at: at + .06, freq: f * 1.9, slideTo: f * 3.1, dur: .05, gain: .06 * k, pan, send: .4 }); audio.noise({ at, dur: .06, gain: .07 * k, freq: 2400, slideTo: 900, q: 1.2, pan }); },
  yes(n, pan) { const f = hz(n); audio.tone({ freq: f, dur: .42, gain: .15, attack: .003, send: .3, pan }); audio.tone({ freq: f * 3.98, dur: .07, gain: .05, pan }); if (n > 3) audio.tone({ at: audio.now + .07, freq: hz(Math.min(10, n + 2)), type: 'triangle', dur: .3, gain: .05, send: .35, pan }); sfx.drop(n, .9, pan, .03); },
  dish(i, k = 1, pan = 0) { const f = wob(hz(i % 11, 990), .006); audio.tone({ freq: f, type: 'triangle', dur: .16, gain: .055 * k, attack: .002, pan, send: .2 }); audio.tone({ freq: f * 2.71, dur: .05, gain: .02 * k, pan }); },
  no() { audio.tone({ freq: 210, dur: .1, gain: .2, slideTo: 120, type: 'triangle' }); audio.tone({ freq: wob(1240), type: 'triangle', dur: .07, gain: .06 }); audio.noise({ dur: .09, gain: .16, band: 'lowpass', freq: 800 }); audio.tone({ at: audio.now + .09, freq: 150, slideTo: 88, dur: .2, gain: .17 }); },
  comb() { audio.noise({ dur: .75, gain: .09, freq: 500, slideTo: 2600, q: .8, send: .3 }); [0, 4, 7, 12].forEach((s, i) => audio.tone({ freq: 392 * 2 ** (s / 12), at: audio.now + .08 + i * .075, dur: .5, gain: .08, send: .35, type: 'triangle' })); },
  tick(s) { audio.tone({ freq: wob(760 + (10 - s) * 45, .01), dur: .045, gain: .05 + (10 - s) * .004, type: 'triangle' }); }
};
const gap = (n) => Math.max(.014, .11 * .945 ** n), side = (n) => Math.min(7, 2 + Math.floor(n / 4));

/* ---------- 한 판 ---------- */
function reset() { G = { score: 0, left: LIMIT, run: false, over: false, hint: 1, log: [], colors: [], bag: [], shown: 0, miss: 0, last: null }; $('#card').hidden = true; document.body.classList.remove('is-over', 'is-low'); bath && newBath(); $('#found').textContent = goal && sudden === goalSudden ? `도전장이 왔어요. ${goal}가지를 넘어 보세요.` : sudden ? '틀리는 순간 끝나요. 천천히 보세요.' : '다른 색 한 장을 골라 보세요.'; $('#b-hint').disabled = false; $('#b-hint').textContent = '어디인지 보기 1'; $('#b-mode').textContent = sudden ? '60초 안에 찾기' : '한 번 틀리면 끝'; $('#time-l').textContent = sudden ? '걸린 시간' : '남은 시간'; next(); hud(); }
function next() {
  if (!G.bag.length) { G.bag = [0, 1, 2, 3, 4, 5, 6, 7]; for (let i = 7; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [G.bag[i], G.bag[j]] = [G.bag[j], G.bag[i]]; } } // 여덟 색상대를 고르게 낸다
  const s = G.bag.pop(), p = pair(C0 + s * Math.PI / 4 + (Math.random() - .5) * .6, gap(G.score)), n = side(G.score); G.sec = s; G.p = p; G.odd = Math.floor(Math.random() * n * n); G.miss = 0; G.hinted = false; G.shown = Math.max(performance.now(), G.hold || 0); const wait = Math.max(0, G.shown - performance.now()); G.n = n; const A = css(p.a), B = css(p.b);
  if (board.children.length !== n * n) { board.style.gridTemplate = `repeat(${n}, minmax(0, 1fr)) / repeat(${n}, minmax(0, 1fr))`; board.replaceChildren(...Array.from({ length: n * n }, (_, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${Math.floor(i / n) + 1}행 ${i % n + 1}열 견본`); b.onclick = () => pick(i); return b; })); board.style.setProperty('--n', n); }
  [...board.children].forEach((b, i) => { b.className = 'chip'; b.disabled = false; b.style.setProperty('--c', i === G.odd ? B : A); if (!reduced()) b.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.07)', opacity: 1, offset: .65 }, { transform: 'none', opacity: 1 }], { duration: 190, delay: wait + (i % n + Math.floor(i / n)) * 9, fill: 'backwards', easing: 'ease-out' }); });
  if (wait && !reduced()) board.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 130, delay: Math.max(0, wait - 90), fill: 'backwards', easing: 'ease-out' });
}
function pick(i) {
  if (G.over) return; audio.ensure(); const b = board.children[i], r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, pan = clamp(x / innerWidth * 2 - 1, -1, 1) * .6; if (!G.run) { G.run = true; G.t0 = G.prev = performance.now(); if (!G.log.length && !G.miss) G.shown = performance.now() - 1200; }
  if (i !== G.odd) { G.miss++; G.chain = 0; sfx.no(); haptic([20, 30, 20]); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); fx.shake(board, 5); if (sudden) { G.log.push({ s: G.sec, t: Math.max(0, performance.now() - G.shown) / 1000, d: G.p.d, miss: 1, ok: 0 }); return finish(); } G.left -= 3; fx.pop(x, y, '-3초', { size: 28, color: '#fff', edge: '#b3321f' }); fx.shake($('.nums'), 7); $('#found').innerHTML = '같은 색이었어요. <b>3초가 줄었어요</b>'; hud(); return; }
  const t = Math.max(0, performance.now() - G.shown) / 1000, A = css(G.p.a), B = css(G.p.b); G.chain = t < 2.2 ? (G.chain || 0) + 1 : 1;
  G.log.push({ s: G.sec, t, d: G.p.d, miss: G.miss, ok: 1, hinted: G.hinted }); G.score++; G.colors.push(A); sfx.yes(G.chain + Math.floor(G.score / 9), pan); haptic(8); if (G.score > best) { best = G.score; localStorage.setItem('wl_color_best', best); WL?.record({ score: best }, (p, n) => n.score > (p.score || 0)); }
  const name = nameOf(G.p.a), up = side(G.score) > side(G.score - 1), to = G.score < 20 ? 4 - G.score % 4 : 0;
  $('#found').innerHTML = `<b>${name}색</b><i style="background:${A}"></i><i style="background:${B}"></i><span class="pips" aria-hidden="true">${G.score < 20 ? [0, 1, 2, 3].map((k) => `<u class="${k < 4 - to || up ? 'on' : ''}"></u>`).join('') : ''}</span>`; G.last = G.p; hud();
  // 찾은 색이 접시에서 쏟아져 물 위에 번진다. 번지는 동안은 시계를 멈춘다
  fx.pop(x, y, `${name}색`, { size: 30, color: '#fff', edge: `color-mix(in srgb, ${A} 62%, #1d1a18)`, font: 'Jua, "Noto Sans KR", sans-serif', life: .85 }); fx.burst(x, y, { kind: 'drop', colors: [A, A, B], n: 10 + Math.min(G.chain, 10) * 2, power: .7 + Math.min(G.chain, 10) * .04 });
  bloom(x, y, A, B, up); G.hold = reduced() ? 0 : performance.now() + (up ? 620 : 330); board.classList.remove('lift'); next();
}
let lastTick = 0;
function frame(now) { requestAnimationFrame(frame); if (!G.run || G.over) return; const dt = document.hidden || performance.now() < (G.hold || 0) ? 0 : Math.min(.25, (now - G.prev) / 1000); G.prev = now; if (dt <= 0) return; if (sudden) G.used = (G.used || 0) + dt; else { G.left -= dt; const s = Math.ceil(G.left); if (s <= 10 && s !== lastTick && s > 0) { lastTick = s; sfx.tick(s); document.body.classList.add('is-low'); } if (G.left <= 0) { G.left = 0; hud(); return finish(); } } hud(); }
function hud() { $('#score').textContent = G.score; $('#best').textContent = best; $('#time').textContent = sudden ? Math.floor(G.used || 0) : Math.max(0, Math.ceil(G.left)); $('#time').classList.toggle('low', !sudden && G.left <= 10); $('#bar i').style.transform = `scaleX(${sudden ? 1 : clamp(G.left / LIMIT)})`; }

/* ---------- 결과: 같은 판 안에서 뒤로 갈수록 어려워진 만큼을 빼고, 색상대끼리 견준다 ---------- */
export function analyse(log) {
  const L = log.filter((q) => q.ok && !q.hinted), n = L.length, out = Array.from({ length: 8 }, () => ({ n: 0, miss: 0, r: 0 })); if (n) { const x = L.map((_, i) => i), y = L.map((q) => Math.log(Math.max(.25, q.t))), mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n, vx = x.reduce((a, v) => a + (v - mx) ** 2, 0), k = vx ? x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0) / vx : 0; L.forEach((q, i) => { const o = out[q.s]; o.n++; o.r += y[i] - (my + k * (i - mx)); }); }
  log.forEach((q) => { out[q.s].miss += q.miss; }); out.forEach((o) => { if (o.n) o.r /= o.n; o.v = o.n || o.miss ? o.r + o.miss * .5 / Math.max(1, o.n) : null; }); return out;
}
function finish() {
  G.over = true; fx.win(.1); closing(); WL?.record({ score: G.score }, (p, n) => n.score > (p.score || 0)); [...board.children].forEach((b, i) => { b.classList.add(i === G.odd ? 'hint' : 'dim'); });
  const A = analyse(G.log), use = A.map((o, i) => ({ ...o, i })).filter((o) => o.v !== null && o.n + o.miss >= 2), w = use.reduce((m, o) => (!m || o.v > m.v ? o : m), null), s = use.reduce((m, o) => (!m || o.v < m.v ? o : m), null), min = smallest();
  $('#c-tag').textContent = sudden ? `한 번 틀릴 때까지, ${Math.round(G.used || 0)}초` : '60초 동안'; $('#c-title').textContent = `${G.score}가지 색을 찾았어요`;
  $('#c-body').textContent = G.score < 8 || !w || w.v < .18 ? (G.score < 8 ? '색상대를 견주려면 여덟 장 이상 찾아야 해요. 한 판 더 해 보세요.' : '어느 한 색상대에 치우치지 않고 고르게 찾았어요.') : `${SECT[w.i]} 쪽에서 가장 오래 걸렸고, ${SECT[s.i]} 쪽은 빨랐어요. 한 색상대에 서너 장뿐이라 참고만 해 주세요.`; if (min) $('#c-body').textContent += ` 가장 작은 색차는 ${min}이었어요(OKLab 거리 × 100).`;
  $('#c-goal').hidden = !(goal && sudden === goalSudden); $('#c-goal').textContent = G.score > goal ? `도전 성공! ${goal}가지를 넘었어요.` : G.score === goal ? `${goal}가지로 비겼어요.` : `도전 점수까지 ${goal - G.score}가지 모자라요.`; $('#b-share').hidden = !G.score;
  $('#pair').innerHTML = `<div><i style="background:${css(G.p.a)}"></i><i style="background:${css(G.p.b)}"></i></div>마지막 두 색을 맞댄 모습`; $('#print').hidden = !G.colors.length; $('#b-save').hidden = !G.colors.length;
  setTimeout(() => { if (!G.over) return; $('#card').hidden = false; lift(); wheel(A); $('#b-again').focus({ preventScroll: true }); }, reduced() ? 200 : 1500); G.A = A;
}
const hueCss = (h, L = .74, C = .12) => { let c = C; while (!inGamut(lch(L, c, h)) && c > .02) c -= .005; return css(rgb8(lch(L, c, h))); };
function wheel(A) { const c = $('#wheel'), d = Math.min(devicePixelRatio || 1, 2), S = 220; c.width = c.height = S * d; const g = c.getContext('2d'); g.scale(d, d); g.translate(S / 2, S / 2); for (let i = 0; i < 120; i++) { const a = i / 120 * 6.2832; g.strokeStyle = hueCss(C0 + a); g.lineWidth = 11; g.beginPath(); g.arc(0, 0, 101, -a - .03, -a + .035); g.stroke(); }
  g.strokeStyle = '#d8d4cb'; g.lineWidth = 1; for (const r of [30, 60, 90]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } A.forEach((o, i) => { const a = i * Math.PI / 4, r = o.v === null ? 0 : clamp(56 - o.v * 52, 16, 90); if (!r) return; g.fillStyle = hueCss(C0 + a, .7, .12); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -a - Math.PI / 8 + .04, -a + Math.PI / 8 - .04); g.closePath(); g.fill(); }); g.fillStyle = '#fdfcf9'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); c.setAttribute('aria-label', '색상환. 부채가 길수록 빨리 찾은 색상대. ' + A.map((o, i) => `${SECT[i]} ${o.v === null ? '기록 없음' : o.v > .18 ? '느림' : o.v < -.18 ? '빠름' : '보통'}`).join(', ')); }
function poster() { const c = document.createElement('canvas'), g = c.getContext('2d'), n = G.colors.length, w = 1080, h = 1080; c.width = w; c.height = h; g.fillStyle = '#fdfcf9'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(70, 70, 940, 800); g.clip(); g.translate(70, 70); bath.paint(g, 940, 800); g.restore(); g.fillStyle = '#2d2b2a'; g.font = '60px Jua, sans-serif'; g.fillText(`${n}가지 색`, 70, 965); g.font = '500 30px "Gothic A1", sans-serif'; g.fillStyle = '#5f5a55'; g.fillText(`다른 색 하나 · ${sudden ? '한 번 틀리면 끝' : '60초'}${smallest() ? ` · 가장 작은 색차 ${smallest()}` : ''}`, 70, 1016); g.textAlign = 'right'; g.fillText('lab.jsbean.art/color-blind', 1010, 965); return c; }

/* ---------- 마블링 물: 처음에는 먹물만 떠 있고, 찾은 색이 차례로 번져 한 판의 그림이 된다 ---------- */
const shop = $('#shop'), sx = shop.getContext('2d'), INK = ['#35322f', '#e9e6df', '#8d8880', '#f4f2ec', '#5d5852', '#d6d2c8']; let bath = null, W = 0, H = 0, unit = 1, idle = 2.4;
view = fitCanvas(shop, { ctx: sx, maxDpr: 1.5, onResize(w, h) {
  W = w; H = h; unit = Math.sqrt(w * h / 259000); const mob = w <= 1100 || w / h <= 1.1, t = (w >= 600 && w <= 1000 && h <= 500) ? Math.min(h - 46, w - 186 - 150) : mob ? Math.min(w - 20, h - 332 + (h <= 700 ? 74 : 0), 620) : Math.min(h - 96, w - 640, 640); document.documentElement.style.setProperty('--t', t + 'px');
  if (!bath) { bath = makeBath(sx); bath.size(w, h); newBath(); } else bath.size(w, h); bath.tick(0);
} });
function newBath() {
  bath.settle(); bath.D.length = 0; const R = rng(Date.now() & 0xffff), u = 30 * unit, spots = [[.12, .16], [.9, .3], [.16, .83], [.82, .9], [.5, .52]];
  for (let k = 0; k < 5; k++) spots.forEach(([x, y], i) => bath.drop(x * W + (R() - .5) * 14 * unit, y * H + (R() - .5) * 14 * unit, u * (1.5 - k * .17) * (i === 4 ? 1.5 : 1), INK[k % 6], { dur: 0, gray: true }));
  bath.comb(.5 + R(), 34 * unit, 74 * unit, 0); bath.swirl(W * .2, H * .12, 1.9, 60 * unit, 0); bath.swirl(W * .8, H * .9, -2.2, 80 * unit, 0); bath.swirl(W * .5, H * .5, 1.4, 120 * unit, 0);
}
/** 찾은 두 색이 동심원으로 번진다. 판이 커질 때는 물을 통째로 빗어 무늬를 바꾼다 */
function bloom(x, y, a, b, up) {
  const calm = reduced(), r = (44 + Math.min(G.chain, 10) * 2.6) * unit, d = (v) => (calm ? 0 : v); bath.settle();
  bath.drop(x, y, r, a, { dur: d(.42) }); bath.drop(x, y, r * .62, b, { dur: d(.36), wait: d(.05) }); bath.drop(x, y, r * .36, a, { dur: d(.32), wait: d(.1) }); bath.drop(x, y, r * .17, '#f7f5ef', { dur: d(.28), wait: d(.15) });
  if (!up) return; if (audio.ctx) sfx.comb(); const L = G.score / 4, v = [[0, 1], [Math.PI / 2, 1], [.7, 1], [2.3, 1], [0, .7]][Math.min(4, L - 1)]; bath.comb(v[0], 62 * unit, 84 * unit * v[1], d(.6)); if (L > 2) bath.swirl(W / 2, H / 2, L % 2 ? 1.7 : -1.7, 130 * unit, d(.7));
  fx.ring(W / 2, H / 2, { color: '#fff', r: Math.max(W, H) * .6, width: 10, life: .7 });
}
/** 끝: 접시가 가라앉고 물이 크게 두 번 돈다 */
function closing() {
  document.body.classList.add('is-over'); const d = reduced() ? 0 : 1.25; bath.settle(); if (!G.colors.length) return; bath.comb(Math.random() < .5 ? 0 : Math.PI / 2, 70 * unit, 46 * unit, d * .7); bath.swirl(W * .34, H * .34, 2.9, 110 * unit, d); bath.swirl(W * .66, H * .66, -2.9, 110 * unit, d); audio.noise({ dur: 1.3, gain: .08, freq: 380, slideTo: 1500, q: .7, send: .4 });
}
/** 물 위의 무늬를 종이에 떠낸다 */
function lift() { const c = $('#print'), r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; c.width = r.width * d; c.height = r.height * d; bath.paint(c.getContext('2d'), c.width, c.height); if (!reduced()) c.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 620, easing: 'ease-out' }); audio.noise({ dur: .4, gain: .06, freq: 2600, slideTo: 1300, q: .6 }); }
loop({ render(_, dt) { if (!G) return; if (!G.run && !G.over && !document.hidden) { idle -= dt; if (idle < 0 && bath.D.length < 70) { idle = 2.1; const x = (.08 + Math.random() * .84) * W, y = Math.random() < .5 ? Math.random() * H * .2 : H * (.8 + Math.random() * .16); inkDrop(x, y, 20, 3); } } bath.tick(dt); } });
let grays = 0;
function inkDrop(x, y, r, n = 2) { const d = reduced() ? 0 : .5; for (let i = 0; i < n; i++) bath.drop(x, y, r * unit * (1 - i * .27), INK[(grays + i) % 4], { dur: d, wait: d && i * .09, gray: true }); grays++; if (d) fx.ring(x, y, { color: 'rgba(255,255,255,.75)', r: r * 2.6, width: 2.5, life: .7 }); }

/* 빈 물은 방울이 떨어지고 저어지며, 접시는 스치면 울린다 */
let hand = null; const UI = 'button:not(.chip), a, input, select, dialog, .wl-dock, .wl-drawer, .wl-intro, .card';
const dishAt = (x, y) => document.elementFromPoint(x, y)?.closest?.('.chip');
function ring(b) { const i = [...board.children].indexOf(b); if (i < 0) return; const now = performance.now(); if (now - lastTouch < 45) return; lastTouch = now; const r = b.getBoundingClientRect(); sfx.dish(i, 1, clamp(r.left / innerWidth * 2 - .7, -1, 1) * .5); if (!reduced()) b.animate([{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '4deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], { duration: 300 }); }
document.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || e.target.closest?.(UI)) return; audio.ensure(); const chip = e.target.closest?.('.chip'); hand = { id: e.pointerId, x: e.clientX, y: e.clientY, on: chip }; if (chip || G.over && !$('#card').hidden) return;
  if (e.target.closest?.('.board')) { let m = null, md = 1e9; for (const b of board.children) { const r = b.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); if (d < md) { md = d; m = b; } } lastTouch = 0; if (m) ring(m); fx.ring(e.clientX, e.clientY, { color: '#8d8880', r: 60, width: 4 }); fx.bump(board, 1.02, 220); return; }
  inkDrop(e.clientX, e.clientY, 27, 3); sfx.drop(Math.random() * 6, .9, clamp(e.clientX / W * 2 - 1, -1, 1) * .6);
});
document.addEventListener('pointermove', (e) => {
  if (!hand || hand.id !== e.pointerId) return; const dx = e.clientX - hand.x, dy = e.clientY - hand.y, d = Math.hypot(dx, dy); if (d < 5) return; const chip = dishAt(e.clientX, e.clientY); if (chip) { if (chip !== hand.on) { hand.on = chip; ring(chip); } } else hand.on = null;
  if (!G.over || $('#card').hidden) { bath.stir(e.clientX, e.clientY, dx, dy, 34 * unit); const n = performance.now(); if (!chip && n - lastTouch > 110) { lastTouch = n; audio.noise({ dur: .16, gain: .035 + Math.min(d, 40) * .0012, freq: wob(700 + d * 22, .2), slideTo: 420, q: 1.6 }); } } hand.x = e.clientX; hand.y = e.clientY;
});
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { hand = null; });

$('#b-new').onclick = reset; $('#b-again').onclick = reset; $('#b-mode').onclick = () => { sudden = !sudden; reset(); }; $('#b-hint').onclick = () => { if (G.over || !G.hint) return; G.hint = 0; G.hinted = true; $('#b-hint').disabled = true; $('#b-hint').textContent = '어디인지 보기 0'; board.children[G.odd].classList.add('hint'); };
$('#b-save').onclick = () => savePNG(poster(), 'marbling'); $('#b-share').onclick = () => WL?.share({ title: '다른 색 하나', text: `다른 색 하나(${sudden ? '한 번 틀리면 끝' : '60초'})에서 ${G.score}가지 색을 찾았어요. 이 점수 넘을 수 있어요?`, url: challengeUrl() }); audio.bindMute($('#b-mute'));
addEventListener('keydown', (e) => { const d = { ArrowUp: -G.n, ArrowDown: G.n, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || G.over) return; e.preventDefault(); const c = $$('.chip', board), i = c.indexOf(document.activeElement); c[clamp(i < 0 ? 0 : i + d, 0, c.length - 1)].focus(); });
reset(); requestAnimationFrame(frame);
window.__lab = { challengeUrl, get G() { return G; }, pair, gap, analyse, fromRGB8 };
