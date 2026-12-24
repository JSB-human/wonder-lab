import { $, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic, rng, pointIn } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { Steam, drawBear, drawPot } from './guest.js';
const WL = window.WonderLab, SLUG = 'n-back', NMAX = 6;
const HERB = ['감초', '대추', '계피', '인삼', '귤피', '박하', '구기자', '국화'];
const KO = ['', '한', '두', '세', '네', '다섯', '여섯'];
const saved = (() => { const e = WL?.load?.()?.[SLUG] || {}; return { n: clamp(Math.round(+e.next) || 2, 1, NMAX), dual: e.dual === true }; })();
const S = { phase: 'idle', n: saved.n, dual: saved.dual, seq: [], i: -1, t: 0, open: Array(9).fill(0), want: Array(9).fill(0), herb: Array(9).fill(0), ans: [], idleT: .6, res: null, speed: 1, vel: Array(9).fill(0), jump: Array(9).fill(0), hold: Array(9).fill(0), rattle: 0, hits: 0 };
/* 손님: 감기 걸린 곰. 같은 서랍을 알아챌 때마다 약재가 약탕기로 날아가고 조금씩 낫는다 */
const B = { t: 0, cure: 0, want: 0, sneeze: 0, joy: 0, joyT: 0, eat: 0, bitter: 0, bowl: 0, hop: 0, look: 0, next: 5 }, POT = { heat: .35, hop: 0, tilt: 0, mix: [] }, air = [], timers = [], steam = new Steam(), later = (f, t) => timers.push({ f, t });
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, pick = (k) => Math.floor(rnd() * k);
const BEAT = () => (S.dual ? 3 : 2.5) / S.speed, SHOW = .95, MATCH = 6, TURNS = 20;

/* ---------- 차례 만들기: 견줄 수 있는 20번 가운데 꼭 6번이 같다. 나머지는 반드시 다르다 ---------- */
export function makeSeq(n, dual) {
  const chans = [[9, 'p'], [HERB.length, 'h']], seq = Array.from({ length: TURNS + n }, () => ({ p: 0, h: 0 }));
  for (const [size, k] of chans) {
    const hits = new Set(); while (hits.size < MATCH) hits.add(n + pick(TURNS));
    seq.forEach((q, i) => {
      if (k === 'h' && !dual) { q.h = 0; q.hm = false; return; }
      if (i < n) q[k] = pick(size); else if (hits.has(i)) q[k] = seq[i - n][k]; else do q[k] = pick(size); while (q[k] === seq[i - n][k]);
      q[k + 'm'] = hits.has(i);
    });
  }
  return seq;
}
export function score(seq, ans, n, k) { let hit = 0, miss = 0, wrong = 0, clean = 0; seq.forEach((q, i) => { if (i < n) return; const said = !!ans[i]?.[k], is = q[k + 'm']; if (is && said) hit++; else if (is) miss++; else if (said) wrong++; else clean++; }); return { hit, miss, wrong, clean, err: miss + wrong }; }

/* ---------- 소리 ---------- */
const sfx = {
  open() { const k = .93 + Math.random() * .14; audio.noise({ dur: .16, gain: .13, freq: 520 * k, slideTo: 1050 * k, q: 1.2 }); audio.tone({ freq: 196 * k, slideTo: 140, dur: .07, gain: .14 }); audio.tone({ freq: 2350 * k, dur: .09, gain: .022, send: .2 }); audio.tone({ freq: 3120 * k, at: audio.now + .035, dur: .07, gain: .012, send: .2 }); },
  toss(i = 0) { audio.noise({ dur: .22, gain: .045, freq: 700, slideTo: 2400, q: .9, pan: .2 - i * .1 }); },
  plop(n = 0) { const f = 250 * 2 ** (Math.min(n, 9) / 12) * (.97 + Math.random() * .06); audio.tone({ freq: f, slideTo: f * 2.5, dur: .1, gain: .17, send: .25 }); audio.noise({ dur: .14, gain: .08, freq: 1500, slideTo: 600, send: .15 }); audio.tone({ freq: f * 1.4, slideTo: f * 3, at: audio.now + .09, dur: .07, gain: .08 }); },
  boil() { const f = 160 + Math.random() * 200; audio.tone({ freq: f, slideTo: f * 1.9, dur: .05, gain: .018, pan: -.3 }); },
  sneeze() { audio.tone({ freq: 210, slideTo: 420, type: 'triangle', dur: .4, gain: .08, cutoff: 1500 }); audio.noise({ at: audio.now + .5, dur: .34, gain: .3, freq: 2600, slideTo: 900, q: .5, send: .3 }); audio.tone({ at: audio.now + .5, freq: 330, slideTo: 120, type: 'sawtooth', dur: .16, gain: .1, cutoff: 1300 }); for (let i = 0; i < 7; i++) audio.tone({ at: audio.now + .56 + i * .055, freq: 150 + Math.random() * 90, slideTo: 100, dur: .04, gain: .11 }); },
  gulp(k) { audio.tone({ freq: 320 - k * 30, slideTo: 130, dur: .12, gain: .16 }); audio.noise({ dur: .05, gain: .05, freq: 900 }); },
  sniff() { audio.noise({ dur: .16, gain: .06, freq: 1500, slideTo: 3200, q: 2 }); audio.noise({ at: audio.now + .2, dur: .13, gain: .05, freq: 1800, slideTo: 3600, q: 2 }); },
  cheer() { [0, 4, 7, 12, 16, 19].forEach((k, i) => { audio.tone({ freq: 392 * 2 ** (k / 12), type: 'triangle', at: audio.now + i * .075, dur: .9, gain: .09, send: .45, cutoff: 3800 }); audio.tone({ freq: 784 * 2 ** (k / 12), at: audio.now + i * .075, dur: .5, gain: .025, send: .5 }); }); [98, 147].forEach((f) => audio.tone({ freq: f, type: 'triangle', at: audio.now + .4, dur: 1.4, gain: .12, cutoff: 900 })); },
  shut() { audio.noise({ dur: .11, gain: .06, freq: 760, slideTo: 380, q: 1.2 }); audio.tone({ freq: 128, slideTo: 84, dur: .08, gain: .16, at: audio.now + .1 }); },
  good(n = 1) { const b = 440 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, n - 1)] / 12); [1, 1.5, 2.52].forEach((f, i) => audio.tone({ freq: b * f, type: i ? 'sine' : 'triangle', at: audio.now + i * .05, dur: .6 - i * .1, gain: .1 / (i + 1), send: .4 })); },
  bad() { audio.tone({ freq: 165, slideTo: 118, type: 'triangle', dur: .17, gain: .17 }); },
  end() { [0, 3, 5, 7, 10, 12].forEach((k, i) => audio.tone({ freq: 220 * 2 ** (k / 12), type: 'triangle', at: audio.now + i * .11, dur: .7, gain: .07, send: .4, cutoff: 1700 })); }
};

/* ---------- 진행 ---------- */
const phrase = (n) => (n === 1 ? '바로 앞' : `${KO[n]} 번 전`);
function paint() {
  $('#n-now').textContent = phrase(S.n); $('#b-dual').setAttribute('aria-pressed', String(S.dual)); $('#b-less').disabled = S.n <= 1; $('#b-more').disabled = S.n >= NMAX;
  $('#lead').textContent = S.dual ? `서랍이나 약재가 ${phrase(S.n)}과 같으면 따로 누르세요.` : `${phrase(S.n)}과 같은 서랍이 열리면 누르세요.`;
  const box = (p, on, s = 38) => `<svg width="${s}" height="${s}" viewBox="0 0 38 38"><rect width="38" height="38" rx="3" fill="#5a3420"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${3 + i % 3 * 11}" y="${3 + Math.floor(i / 3) * 11}" width="10" height="10" fill="${i === p ? (on ? '#ecc257' : '#f5edd8') : '#8a5a38'}"/>`).join('')}</svg>`;
  const ex = [4, 1, 6, 3, 8, 5].slice(0, Math.max(0, S.n - 1)); $('#how').innerHTML = [box(2, true, S.n > 4 ? 30 : 38), ...ex.map((p) => box(p, false, S.n > 4 ? 30 : 38)), box(2, true, S.n > 4 ? 30 : 38)].join('<span>›</span>');
}
function start() {
  audio.ensure(); S.seq = makeSeq(S.n, S.dual); S.ans = []; S.i = -1; S.t = -.9; S.phase = 'play'; S.want.fill(0); S.hold.fill(0); S.res = null; S.hits = 0; timers.length = 0; Object.assign(B, { want: 0, cure: Math.min(B.cure, .4), joyT: 0, sneeze: 0, bowl: 0, bitter: 0, eat: 0 }); Object.assign(POT, { mix: [], tilt: 0 }); $('#res').hidden = true; $('#set').hidden = true; $('#play').hidden = false; $('#b-herb').hidden = !S.dual; $('#ans').classList.toggle('two', S.dual); $('#k-pos').textContent = S.dual ? 'A 또는 ←' : '스페이스 또는 ←';
  for (const b of ['#b-pos', '#b-herb']) $(b).className = 'same'; $('#turn').textContent = '첫 서랍을 기다려요'; WL?.record({ dual: S.dual, next: S.n });
}
function stop() { S.phase = 'idle'; S.want.fill(0); timers.length = 0; B.want = 0; B.joyT = 0; B.next = 4; S.idleT = 1.2; $('#set').hidden = false; $('#play').hidden = true; $('#res').hidden = true; paint(); }
function turn() {
  if (S.i >= S.n) for (const [k, b] of [['p', '#b-pos'], ['h', '#b-herb']]) if (S.seq[S.i][k + 'm'] && !S.ans[S.i]?.[k]) { const e = $(b); e.classList.add('late'); if (!B.sneeze) { sfx.sniff(); say2(C.bx + C.bs * 1.3, C.by - C.bs * 1.3, '훌쩍', '#dff0f4'); } setTimeout(() => e.classList.remove('late'), 420); }
  S.i++; S.t = 0; for (const b of ['#b-pos', '#b-herb']) $(b).classList.remove('good', 'bad');
  if (S.i >= S.seq.length) return finish();
  const q = S.seq[S.i]; S.ans[S.i] = {}; S.herb[q.p] = q.h; S.want[q.p] = 1; if (S.open[q.p] > .3) S.open[q.p] = 0; S.jump[q.p] = 1; B.look = (q.p % 3) - 1; sfx.open(); haptic(5);
  $('#turn').textContent = S.i < S.n ? `기억만 해 두세요 ${S.i + 1}/${S.n}` : `${S.i - S.n + 1} / ${TURNS}`;
}
function say(k) {
  if (S.phase !== 'play' || S.i < 0) return; const b = $(k === 'p' ? '#b-pos' : '#b-herb');
  if (S.i < S.n) { WL?.toast('아직은 기억만 해 두면 돼요.', 1000); return; }
  if (S.ans[S.i][k] || (k === 'h' && !S.dual)) return; const ok = S.seq[S.i][k + 'm']; S.ans[S.i][k] = performance.now(); b.classList.add(ok ? 'good' : 'bad'); haptic(ok ? 10 : [20, 40, 20]); const [x, y, w, h] = cell(S.seq[S.i].p);
  if (ok) { S.hits++; B.want = Math.min(.92, S.hits / (MATCH * (S.dual ? 2 : 1))); sfx.good(S.hits); S.jump[S.seq[S.i].p] = 1; for (let j = 0; j < 3; j++) toss(S.seq[S.i].p, S.seq[S.i].h, j); fx.ring(x + w / 2, y + h * .4, { color: '#f6dd92', r: w * .75, width: 6 }); fx.burst(x + w / 2, y + h * .3, { kind: 'chip', colors: HUE[S.seq[S.i].h], n: 14, power: .75 }); say2(x + w / 2, y + h * .1, PRAISE[Math.min(S.hits, PRAISE.length) - 1], '#ffe7a0'); fx.bump(b, 1.05); }
  else { sfx.bad(); sneeze(); }
}
const PRAISE = ['맞아요', '척척', '용하네요', '손이 빨라요', '명의예요', '신통해요'], HUE = [['#ecc670', '#a9713a'], ['#a3281c', '#e0705a'], ['#a8673a', '#54290f'], ['#d9bd85', '#f1e2b8'], ['#ef9a35', '#c96a16'], ['#5d9a58', '#9cc487'], ['#d4322a', '#ff8a70'], ['#f3ca3d', '#dfa516']];
const say2 = (x, y, s, color) => fx.pop(x, y, s, { color, edge: 'rgba(50,26,12,.9)', size: 25, font: '"Song Myung", serif', life: 1 });
/** 약재 하나가 서랍에서 튀어 약탕기로 날아간다 */
function toss(i, k, j = 0) { if (!C) return; const [x, y, w, h] = cell(i); if (reduced()) { land(k, j); return; } air.push({ k, x: x + w * (.35 + j * .15), y: y + h * .2, x1: C.px, y1: C.py - C.ps * 1.55, t: -j * .07, d: .55, a: Math.random() * 6, va: 5 + Math.random() * 6, up: 40 + h * .5, land: 1, j }); if (!j) sfx.toss(i % 3); }
function land(k, j) { POT.hop = 1; POT.mix.push(k); sfx.plop(POT.mix.length % 10); steam.add(C.px, C.py - C.ps * 1.6, 3, 1.5); fx.burst(C.px, C.py - C.ps * 1.6, { kind: 'drop', colors: ['#7b4322', '#c48a55'], n: 5, power: .5 }); if (S.phase === 'idle' && POT.mix.length >= 6) { POT.mix = []; later(() => { if (S.phase === 'idle') sip(); }, .5); } }
/** 재채기: 약장이 통째로 덜컹거린다 */
function sneeze() { if (B.sneeze || B.joyT > 0) return; B.sneeze = .001; sfx.sneeze(); later(() => { S.rattle = 1; say2(C.bx - C.bs * 1.1, Math.max(C.by - C.bs * 1.1, C.mob ? 138 : 0), '에취', '#dff0f4'); fx.shake(cv, 7, 340); fx.shake(room, 4, 340); fx.burst(C.bx, C.by - C.bs * .4, { kind: 'drop', colors: ['#cfe6ec', '#ffffff'], n: 14, power: .9 }); fx.burst(C.bx, C.y + 10, { kind: 'dust', colors: ['#e9d8b0'], n: 9, power: .7 }); }, .5); }
/** 쉬는 동안 약재를 충분히 넣으면 곰이 한 모금 마신다. 단 것이 많으면 웃고, 아니면 쓴 표정 */
function sip() { B.bowl = .001; [0, 1, 2].forEach((k) => later(() => sfx.gulp(k), .3 + k * .22)); const sweet = SWEET > 0; SWEET = 0; later(() => { if (S.phase !== 'idle') return; if (sweet) { B.joyT = 1.6; B.want = .7; sfx.good(4); say2(C.bx, C.by - C.bs * 1.9, '달아요', '#ffe7a0'); } else { B.bitter = 1; sfx.bad(); say2(C.bx, C.by - C.bs * 1.9, '써요', '#d9e8c0'); } }, 1.1); }
let SWEET = 0;
/** 다 나았을 때 */
function healed() { B.want = 1; B.cure = 1; B.joyT = 9; sfx.cheer(); say2(C.bx, C.by - C.bs * 1.9, '다 나았어요', '#ffe7a0'); air.push({ towel: 1, x: C.bx, y: C.by - C.bs * 1.5, vx: 130, vy: -330, t: 0, d: 1.8, a: 0, va: 6 }); fountain(); haptic([12, 40, 22]); }
/** 서랍이 차례로 다 열리며 약재가 분수처럼 솟는다 */
function fountain() { for (let i = 0; i < 9; i++) later(() => { S.herb[i] = i % 8; S.want[i] = 1; S.hold[i] = 1.1; S.jump[i] = 1; S.open[i] = 0; sfx.open(); const [x, y, w, h] = cell(i); if (!reduced()) for (let j = 0; j < 6; j++) air.push({ k: i % 8, x: x + w * (.2 + j * .12), y: y + h * .25, vx: (j - 2.5) * 44 + (Math.random() - .5) * 60, vy: -(430 + Math.random() * 380), t: 0, d: 2.2, a: Math.random() * 6, va: (Math.random() - .5) * 14 }); }, i * .07); }
function icon(q, i, k) {
  const is = q[k + 'm'], said = !!S.ans[i]?.[k], st = i < S.n ? 'pre' : is && said ? 'hit' : is ? 'miss' : said ? 'false' : 'ok', c = { hit: ['#e3b64c', '#a87710'], miss: ['none', '#8c2f1c'], false: ['none', '#6b6256'], pre: ['none', 'none'], ok: ['none', 'none'] }[st];
  const inner = k === 'p' ? Array.from({ length: 9 }, (_, j) => `<rect x="${5 + j % 3 * 7}" y="${5 + Math.floor(j / 3) * 7}" width="6" height="6" fill="${j === q.p ? '#4a2817' : '#d8c6a2'}"/>`).join('') : `<text x="15" y="20" text-anchor="middle" font-size="15" fill="#3a2114">${q.h === 3 ? '삼' : HERB[q.h][0]}</text>`;
  return `<svg width="30" height="30" viewBox="0 0 30 30" role="img" aria-label="${i + 1}번째 ${{ hit: '맞힘', miss: '놓침', false: '헛짚음', pre: '기억만', ok: '다름' }[st]}"><rect x="1.5" y="1.5" width="27" height="27" fill="${c[0]}" stroke="${c[1]}" stroke-width="2.5"/>${inner}${st === 'false' ? '<path d="M3 27 27 3" stroke="#6b6256" stroke-width="2"/>' : ''}</svg>`;
}
function finish() {
  S.phase = 'done'; S.want.fill(0); const ks = S.dual ? ['p', 'h'] : ['p'], r = ks.map((k) => score(S.seq, S.ans, S.n, k)), worst = Math.max(...r.map((q) => q.err)), n = S.n;
  const pass = worst <= 3, down = worst >= 6; S.res = { n, r, pass }; S.n = clamp(n + (pass ? 1 : down ? -1 : 0), 1, NMAX);
  WL?.record({ next: S.n, dual: S.dual }); if (pass) WL?.record({ n, dual: S.dual, err: worst }, (p, q) => { const v = (z) => (+z.n || 0) * 100 + (z.dual ? 50 : 0) - (+z.err || 0); return v(q) > v(p); });
  $('#r-title').textContent = `${phrase(n)}, ${pass ? '잘 기억했어요' : down ? '많이 헷갈렸어요' : '아슬아슬했어요'}`;
  $('#r-txt').textContent = r.map((q, i) => `${S.dual ? (i ? '약재는 ' : '서랍은 ') : ''}${q.hit ? `같았던 ${MATCH}번 중 ${q.hit}번을 알아챘고` : `같았던 ${MATCH}번을 모두 지나쳤고`}${q.wrong ? `, ${q.wrong}번은 헛짚었어요.` : ', 헛짚은 적은 없어요.'}`).join(' ') + (S.n > n ? ' 다음은 한 걸음 더 멀리 가요.' : S.n < n ? ' 한 걸음 가까이에서 다시 해 봐요.' : pass ? '' : ' 세 번 안으로 틀리면 다음 단계예요.');
  $('#rows').innerHTML = ks.map((k) => `<div>${S.dual ? `<h3>${k === 'p' ? '서랍' : '약재'}</h3>` : ''}<div class="line">${S.seq.map((q, i) => icon(q, i, k)).join('')}</div></div>`).join('');
  $('#b-next').textContent = `${phrase(S.n)}으로 ${S.n > n ? '계속' : '다시'}`; $('#play').hidden = true; paint(); $('#seal').textContent = pass ? '완쾌' : '한 첩 더'; $('#seal').className = pass ? 'ok' : '';
  // 곰이 약을 마신다: 나으면 서랍이 모두 열리며 약재가 솟고, 덜 나으면 크게 재채기한다
  B.sneeze = 0; B.bowl = .001; [0, 1, 2, 3].forEach((k) => later(() => sfx.gulp(k), .25 + k * .2)); later(() => { if (pass) healed(); else { B.bitter = 1; sfx.end(); sneeze(); } }, 1.1);
  setTimeout(() => { if (S.phase === 'done') { $('#res').hidden = false; $('#b-next').focus({ preventScroll: true }); } }, reduced() ? 50 : 2700);
}

/* ---------- 그리기 준비 ---------- */
let W = 0, H = 0, D = 1, C = null; const room = $('#room'), rx = room.getContext('2d'), cv = $('#cv'), cx = cv.getContext('2d');
let fronts = [], herbs = [], bits = [];
function cell(i) { const { gx, gy, cw, ch, gap } = C; return [gx + (i % 3) * (cw + gap), gy + Math.floor(i / 3) * (ch + gap), cw, ch]; }
function layout() {
  const mob = W <= 860 || (W >= 600 && W <= 1000 && H <= 500);
  if (W >= 600 && W <= 1000 && H <= 500) { const h = H - 90, w = Math.min(W - 306, h * 1.7); C = { mob, x: 294 + (W - 306 - w) / 2, y: 80, w, h, room: 62 }; }
  else if (mob) { const top = H < 600 ? 140 : 152, bot = Math.max(top + 120, H - 68 - 132), w = Math.min(W - 20, 560, (bot - top) * 1.5), h = Math.min(bot - top, w * 1.12); C = { mob, x: (W - w) / 2, y: top + (bot - top - h) * .6, w, h }; C.room = C.y - 82; }
  else { const x = 386, w = Math.min(W - x - 56, 860), h = Math.min(H - 220, w * .8); C = { mob, x: x + (W - x - 56 - w) * .35, y: 146 + (H - 220 - h) * .4, w, h, room: 118 }; }
  const p = mob ? 13 : 24, gap = mob ? 7 : 12; Object.assign(C, { p, gap, gx: C.x + p, gy: C.y + p + (mob ? 4 : 12), cw: (C.w - p * 2 - gap * 2) / 3, ch: (C.h - p * 2 - (mob ? 8 : 24) - gap * 2) / 3 });
  C.by = C.y - 8; C.bs = clamp(C.room / 1.72, 30, 66); C.bx = C.x + C.w * .68; C.ps = C.bs * .84; C.px = C.x + C.w * .2; C.py = C.y - 4; bits = HERB.map((_, i) => makeBit(i, C.mob ? 34 : 46)); fronts = Array.from({ length: 9 }, (_, i) => makeFront(C.cw, C.ch, 40 + i)); herbs = HERB.map((_, i) => makeHerb(i, C.cw * .86, C.ch * .56)); drawRoom();
}
const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * D); c.height = Math.ceil(h * D); const g = c.getContext('2d'); g.scale(D, D); return [c, g]; };
function grain(g, w, h, seed, base, dark, light, vertical = false) {
  const R = rng(seed); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = base; g.fillRect(0, 0, w, h); if (vertical) { g.translate(w, 0); g.rotate(Math.PI / 2); [w, h] = [h, w]; }
  const ky = R() * h, kx = R() * w, amp = 6 + R() * 16; for (let y = -20; y < h + 20; y += 1.6 + R() * 2.4) { g.strokeStyle = R() < .64 ? dark : light; g.globalAlpha = .05 + R() * .26; g.lineWidth = .4 + R() * 1.5; g.beginPath(); for (let x = -4; x <= w + 12; x += 14) { const d = Math.exp(-(((x - kx) / (w * .22)) ** 2) - ((y - ky) / 34) ** 2), yy = y + Math.sign(y - ky) * d * amp + Math.sin(x * .011 + seed) * 2.4; x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); }
  g.restore();
}
const brass = (g, x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#f6dd92'); q.addColorStop(.4, '#c79a3f'); q.addColorStop(.65, '#e6c46d'); q.addColorStop(1, '#7d5719'); return q; };
function makeFront(w, h, seed) {
  const [c, g] = off(w, h); grain(g, w, h, seed, '#8f5a35', '#4a2712', '#c98f5c');
  const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,220,170,.22)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,12,2,.34)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(40,18,6,.6)'; g.lineWidth = 1.4; g.strokeRect(w * .05, w * .05, w * .9, h - w * .1); g.strokeStyle = 'rgba(255,220,170,.28)'; g.lineWidth = 1; g.strokeRect(w * .05 + 1.4, w * .05 + 1.4, w * .9, h - w * .1);
  g.fillStyle = 'rgba(255,230,190,.5)'; g.fillRect(0, 0, w, 1.4); g.fillStyle = 'rgba(20,8,2,.6)'; g.fillRect(0, h - 2, w, 2); g.fillRect(w - 1.5, 0, 1.5, h);
  const r = Math.min(w, h) * .115, x = w / 2, y = h * .44; // 앞바탕(꽃 모양 장석)과 고리
  g.fillStyle = 'rgba(25,10,2,.45)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + 2 + Math.cos(i * 1.047) * r * .72, y + 4 + Math.sin(i * 1.047) * r * .72, r * .52, 0, 7); g.fill(); }
  g.fillStyle = brass(g, x - r * 1.2, y - r * 1.2, x + r, y + r * 1.3); for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.047) * r * .72, y + Math.sin(i * 1.047) * r * .72, r * .52, 0, 7); g.fill(); } g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.fill();
  g.fillStyle = '#5e3f10'; g.beginPath(); g.arc(x, y, r * .24, 0, 7); g.fill(); g.lineWidth = r * .22; g.strokeStyle = 'rgba(25,10,2,.5)'; g.beginPath(); g.arc(x + 2, y + r * 1.02 + 4, r, 0, 7); g.stroke(); g.strokeStyle = brass(g, x - r, y, x + r, y + r * 2.2); g.beginPath(); g.arc(x, y + r * 1.02, r, 0, 7); g.stroke();
  return c;
}
function makeHerb(k, w, h) { // 약재 더미: 아래서 위로 쌓아 그린다
  const [c, g] = off(w, h), R = rng(k * 31 + 5), n = [44, 26, 17, 11, 24, 46, 110, 34][k], u = w / 150; const q = [];
  for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()); q.push([w / 2 + Math.cos(a) * d * w * (k === 3 || k === 2 ? .22 : .4), h * .56 + Math.sin(a) * d * h * .32, R() * 6.283]); } q.sort((a, b) => a[1] - b[1]);
  for (const [x, y, a] of q) piece(g, k, x, y, a, u, R);
  return c;
}
/** 날아다닐 약재 한 조각 */
function makeBit(k, d) { const [c, g] = off(d, d), R = rng(k * 17 + 3); piece(g, k, d / 2, d / 2, k === 2 || k === 3 ? .4 : .7, d / (k === 3 ? 88 : k === 2 ? 76 : k === 6 ? 20 : 36), R); return c; }
function piece(g, k, x, y, a, u, R) {
    g.save(); g.translate(x, y); g.shadowColor = 'rgba(30,14,4,.5)'; g.shadowBlur = 3 * D; g.shadowOffsetY = 1.6 * D; const s = (.85 + R() * .35) * u, el = (rx0, ry0, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, rx0 * s, ry0 * s, 0, 0, 7); g.fill(); g.shadowColor = 'transparent'; };
    if (k === 0) { g.rotate(a); el(13, 6.2, '#a9713a'); g.fillStyle = '#ecc670'; g.beginPath(); g.ellipse(0, -.5 * s, 11.4 * s, 4.8 * s, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(140,88,30,.7)'; g.lineWidth = .7; for (let j = 0; j < 5; j++) { const t = j * .63 + a; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(t) * 10 * s, Math.sin(t) * 4.2 * s); g.stroke(); } }
    if (k === 1) { g.rotate(a * .3); el(13, 9.4, `hsl(${6 + R() * 8} 66% ${23 + R() * 9}%)`); g.strokeStyle = 'rgba(40,4,2,.55)'; g.lineWidth = 1; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(-9 * s, (-5 + j * 2.6) * s); g.quadraticCurveTo(0, (-7 + j * 3 + R() * 3) * s, 9 * s, (-5 + j * 2.4) * s); g.stroke(); } g.fillStyle = 'rgba(255,190,150,.42)'; g.beginPath(); g.ellipse(-4 * s, -4 * s, 4 * s, 1.7 * s, -.4, 0, 7); g.fill(); }
    if (k === 2) { g.rotate((a % 1.2) - .6); const L = 34 * s; g.fillStyle = '#7b4322'; g.fillRect(-L, -5 * s, L * 2, 10 * s); g.shadowColor = 'transparent'; g.fillStyle = '#a8673a'; g.fillRect(-L, -4 * s, L * 2, 3 * s); g.fillStyle = '#54290f'; g.fillRect(-L, 2.6 * s, L * 2, 1.6 * s); for (const e of [-L, L]) { g.fillStyle = '#c48a55'; g.beginPath(); g.ellipse(e, 0, 2.4 * s, 5 * s, 0, 0, 7); g.fill(); g.fillStyle = '#4d260e'; g.beginPath(); g.ellipse(e, 0, 1.3 * s, 3 * s, 0, 0, 7); g.fill(); } }
    if (k === 3) { g.rotate((a % 1) - .5); g.strokeStyle = '#d9bd85'; g.lineCap = 'round'; g.lineWidth = 10 * s; g.beginPath(); g.moveTo(-22 * s, 0); g.lineTo(6 * s, 1 * s); g.stroke(); g.shadowColor = 'transparent'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(5 * s, 0); g.quadraticCurveTo(20 * s, -3 * s, 34 * s, -7 * s); g.moveTo(5 * s, 2 * s); g.quadraticCurveTo(18 * s, 6 * s, 30 * s, 12 * s); g.stroke(); g.lineWidth = 1.2; for (const [p0, p1] of [[34, -7], [30, 12]]) { g.beginPath(); g.moveTo(p0 * s, p1 * s); g.lineTo((p0 + 14) * s, (p1 * 1.7) * s); g.stroke(); } g.strokeStyle = 'rgba(130,90,40,.6)'; g.lineWidth = .8; for (let j = -4; j < 1; j++) { g.beginPath(); g.moveTo(j * 5 * s, -4.4 * s); g.lineTo((j * 5 + 1) * s, 4.4 * s); g.stroke(); } g.strokeStyle = 'rgba(255,246,220,.6)'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(-20 * s, -2.6 * s); g.lineTo(3 * s, -2 * s); g.stroke(); }
    if (k === 4) { g.rotate(a); g.strokeStyle = '#c96a16'; g.lineCap = 'round'; g.lineWidth = 9 * s; g.beginPath(); g.arc(0, 0, 13 * s, .3, 2.5); g.stroke(); g.shadowColor = 'transparent'; g.strokeStyle = '#ef9a35'; g.lineWidth = 5.6 * s; g.beginPath(); g.arc(0, 0, 13.6 * s, .32, 2.45); g.stroke(); g.fillStyle = 'rgba(140,64,6,.6)'; for (let j = 0; j < 12; j++) { const t = .4 + R() * 2; g.fillRect(Math.cos(t) * (12 + R() * 4) * s, Math.sin(t) * (12 + R() * 4) * s, 1, 1); } }
    if (k === 5) { g.rotate(a); g.fillStyle = `hsl(${96 + R() * 26} 34% ${27 + R() * 15}%)`; g.beginPath(); g.moveTo(-14 * s, 0); g.quadraticCurveTo(-3 * s, -10 * s, 15 * s, 0); g.quadraticCurveTo(-3 * s, 10 * s, -14 * s, 0); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(215,232,190,.5)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-14 * s, 0); g.lineTo(14 * s, 0); for (let j = -2; j < 3; j++) { g.moveTo(j * 4 * s, 0); g.lineTo((j * 4 + 3) * s, -4 * s); g.moveTo(j * 4 * s, 0); g.lineTo((j * 4 + 3) * s, 4 * s); } g.stroke(); }
    if (k === 6) { g.rotate(a); el(6.4, 3.4, `hsl(${2 + R() * 14} 78% ${36 + R() * 12}%)`); g.fillStyle = 'rgba(255,210,180,.5)'; g.fillRect(-2 * s, -1.8 * s, 3 * s, 1); }
    if (k === 7) { g.fillStyle = '#e9b41f'; for (let j = 0; j < 14; j++) { g.save(); g.rotate(a + j * .449); g.fillStyle = j % 2 ? '#f3ca3d' : '#dfa516'; g.beginPath(); g.ellipse(8 * s, 0, 6 * s, 2.1 * s, 0, 0, 7); g.fill(); g.restore(); g.shadowColor = 'transparent'; } g.fillStyle = '#a4660c'; g.beginPath(); g.arc(0, 0, 4 * s, 0, 7); g.fill(); g.fillStyle = '#d39320'; g.beginPath(); g.arc(-.6 * s, -.8 * s, 2.7 * s, 0, 7); g.fill(); }
    g.restore();
}
function drawRoom() {
  const g = rx, R = rng(9), floor = C.mob ? Math.min(H - 190, C.y + C.h + 4) : H - 76; g.clearRect(0, 0, W, H);
  const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#c0d2c1'); q.addColorStop(1, '#93ab99'); g.fillStyle = q; g.fillRect(0, 0, W, H); // 옥색 한지 벽
  for (let i = 0; i < W * H / 900; i++) { g.strokeStyle = `rgba(${R() < .6 ? '255,255,240' : '60,90,70'},${R() * .16})`; g.lineWidth = .6; const x = R() * W, y = R() * H, a = R() * 6.3, l = 5 + R() * 16; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + .6) * l * 1.6, y + Math.sin(a + .6) * l * 1.6); g.stroke(); }
  g.save(); g.transform(1, 0, -.42, 1, C.mob ? W * .5 : 300, -40); g.fillStyle = 'rgba(255,248,214,.3)'; const cw = C.mob ? 44 : 74, ch = C.mob ? 66 : 92; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (!((r + c) % 7 === 6)) g.fillRect(c * cw, r * ch, cw - 8, ch - 8); g.restore(); // 창살 그림자
  // 마루
  g.save(); g.translate(0, floor); grain(g, W, H - floor + 2, 3, '#a8764a', '#5b341a', '#dba873'); g.fillStyle = 'rgba(50,24,8,.5)'; g.fillRect(0, 0, W, 2); const fg = g.createLinearGradient(0, 0, 0, 60); fg.addColorStop(0, 'rgba(40,18,6,.35)'); fg.addColorStop(1, 'rgba(40,18,6,0)'); g.fillStyle = fg; g.fillRect(0, 0, W, 60); g.restore();
  // 천장에 매단 약봉지
  if (!C.mob) for (const [x, len] of [[C.x + C.w + 50, 210], [C.x + C.w + 106, 120], [C.x + C.w + 160, 270]]) { if (x > W + 20) continue; g.strokeStyle = '#6d5a3c'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, len); g.stroke(); for (let j = 0; j < 3; j++) { const y = len + j * 58; g.fillStyle = 'rgba(40,40,20,.2)'; g.fillRect(x - 17, y + 6, 46, 50); const p = g.createLinearGradient(x - 23, 0, x + 23, 0); p.addColorStop(0, '#fbf4e1'); p.addColorStop(1, '#d9caa6'); g.fillStyle = p; g.fillRect(x - 23, y, 46, 50); g.strokeStyle = 'rgba(100,70,30,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 23, y); g.lineTo(x, y + 19); g.lineTo(x + 23, y); g.moveTo(x, y + 19); g.lineTo(x, y + 50); g.stroke(); g.strokeStyle = '#a3301c'; g.beginPath(); g.moveTo(x - 23, y + 26); g.lineTo(x + 23, y + 26); g.stroke(); } }
  // 약장 몸통
  const { x, y, w, h, p } = C; g.fillStyle = 'rgba(25,18,8,.3)'; g.beginPath(); g.moveTo(x + 14, y + 16); g.lineTo(x + w + 30, y + 30); g.lineTo(x + w + 26, floor + 12); g.lineTo(x + 8, floor + 12); g.fill();
  const legs = floor + 12 - y - h; if (legs > 4) for (const lx of [x + 4, x + w - p - 4]) { g.save(); g.translate(lx, y + h - 2); grain(g, p, legs, 71, '#5d351d', '#2a1206', '#91603a', true); g.restore(); }
  g.save(); g.translate(x - 7, y - 9); grain(g, w + 14, 15, 8, '#7a4a2a', '#371a0a', '#b27c4c'); g.fillStyle = 'rgba(255,230,190,.45)'; g.fillRect(0, 0, w + 14, 1.5); g.restore();
  g.save(); g.translate(x, y + 5); grain(g, w, h - 5, 21, '#633a20', '#2e1408', '#9b6a42', true); const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(255,220,170,.16)'); sh.addColorStop(1, 'rgba(20,8,0,.34)'); g.fillStyle = sh; g.fillRect(0, 0, w, h - 5); g.restore();
  const b = C.mob ? 24 : 42; for (const [cxx, cy, sx, sy] of [[x, y + 6, 1, 1], [x + w, y + 6, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { g.save(); g.translate(cxx, cy); g.scale(sx, sy); g.fillStyle = brass(g, 0, 0, b, b); g.beginPath(); g.moveTo(0, 0); g.lineTo(b, 0); g.quadraticCurveTo(b * .72, b * .16, b * .3, b * .3); g.quadraticCurveTo(b * .16, b * .72, 0, b); g.fill(); g.fillStyle = '#5e3f10'; for (const [dx, dy] of [[.17, .17], [.6, .08], [.08, .6]]) { g.beginPath(); g.arc(dx * b, dy * b, 1.6, 0, 7); g.fill(); } g.restore(); }
  for (let i = 0; i < 9; i++) { const [a, d, cw2, ch2] = cell(i); g.fillStyle = '#170a03'; g.fillRect(a - 2, d - 2, cw2 + 4, ch2 + 4); }
}
fitCanvas(room, { ctx: rx }); fitCanvas(cv, { ctx: cx, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });

function drawer(g, i) {
  let [x, y, w, h] = cell(i); const o = S.open[i], e = o < 1 ? 1 - (1 - o) ** 2 : 1 + (o - 1) * .9, j = S.jump[i]; if (S.rattle > .02) { x += Math.sin(T * 70 + i * 2) * 3.2 * S.rattle; y += Math.abs(Math.sin(T * 48 + i)) * 4 * S.rattle; } if (o < .004) { g.drawImage(fronts[i], x, y, w, h); return; }
  const s = 1 + .1 * e, fw = w * s, fx = x + w / 2 - fw / 2, fy = y + h * .4 * e, fh = h * (1 - .22 * e) * s, inset = w * .05;
  g.fillStyle = 'rgba(16,6,1,.42)'; g.fillRect(fx + 7 * e, fy + 14 * e, fw, fh);
  const yt = y + h * .03; g.fillStyle = '#c69a68'; g.beginPath(); g.moveTo(x + inset * .4, yt); g.lineTo(x + w - inset * .4, yt); g.lineTo(fx + fw, fy + 3); g.lineTo(fx, fy + 3); g.fill(); // 서랍 테두리와 속
  const q = g.createLinearGradient(0, yt, 0, fy); q.addColorStop(0, '#1d0d04'); q.addColorStop(1, '#6a4022'); g.fillStyle = q; g.beginPath(); g.moveTo(x + inset * 1.3, yt); g.lineTo(x + w - inset * 1.3, yt); g.lineTo(fx + fw - inset * 1.1, fy - 1); g.lineTo(fx + inset * 1.1, fy - 1); g.fill();
  const hb = herbs[S.herb[i]], hw = w * .86, hh = h * .56; g.save(); g.beginPath(); g.rect(x - 10, y - h * .5, w + 20, fy - y + h * .5 + 2); g.clip(); g.globalAlpha = clamp(e * 2 - .3); const lift = Math.sin(clamp(1 - j) * Math.PI) * (j > .01 ? h * .2 : 0), sq = 1 + Math.sin(clamp(1 - j) * Math.PI) * .12; g.drawImage(hb, x + w / 2 - hw / 2, fy - hh * .86 * sq - lift, hw, hh * sq); g.restore();
  g.drawImage(fronts[i], fx, fy, fw, fh); g.fillStyle = `rgba(255,236,196,${.12 * e})`; g.fillRect(fx, fy, fw, fh); g.fillStyle = '#e0b581'; g.fillRect(fx, fy - 3, fw, 4);
}
let T = 0, boilT = 0;
function guest(dt) {
  B.t += dt; B.cure = damp(B.cure, B.want, 2.2, dt); B.joyT = Math.max(0, B.joyT - dt); B.joy = damp(B.joy, B.joyT > 0 ? 1 : 0, 9, dt); B.hop = B.joy * Math.abs(Math.sin(B.t * 7)) * (reduced() ? 0 : 1); B.bitter = Math.max(0, B.bitter - dt * .6); B.look = damp(B.look, 0, .8, dt);
  if (B.sneeze > 0) { B.sneeze += dt / 1.1; if (B.sneeze >= 1) { B.sneeze = 0; if (S.phase === 'idle') B.want = 0; } } if (B.bowl > 0) { B.bowl += dt / 1.15; if (B.bowl >= 1) B.bowl = 0; }
  if (S.phase === 'idle') { B.next -= dt; if (B.next < 0) { B.next = 9 + Math.random() * 7; if (!B.bowl && !(B.joyT > 0)) sneeze(); } }
  POT.hop = damp(POT.hop, 0, 6, dt); POT.heat = damp(POT.heat, clamp(.35 + (S.phase === 'play' ? S.hits * .1 : POT.mix.length * .06)), 2, dt); boilT -= dt; if (boilT < 0) { boilT = .5 - POT.heat * .34 + Math.random() * .2; steam.add(C.px, C.py - C.ps * 1.6, 1, .8 + POT.heat * .5); if (audio.ctx && S.phase !== 'done') sfx.boil(); }
}
function drawAir(g, dt) {
  for (const p of air) {
    p.t += dt; if (p.t < 0) continue; p.a += p.va * dt; let x, y; if (p.land) { const k = clamp(p.t / p.d); x = lerp(p.x, p.x1, k); y = lerp(p.y, p.y1, k * k * (3 - 2 * k)) - Math.sin(k * Math.PI) * p.up; if (k >= 1) { p.done = 1; land(p.k, p.j); continue; } } else { p.vy += 1150 * dt; p.x += p.vx * dt; p.y += p.vy * dt; x = p.x; y = p.y; if (p.t > p.d || y > H + 40) { p.done = 1; continue; } }
    g.save(); g.translate(x, y); g.rotate(p.a); if (p.towel) { g.fillStyle = '#dff0f4'; g.fillRect(-C.bs * .5, -C.bs * .13, C.bs, C.bs * .27); g.fillStyle = '#79aebd'; g.fillRect(-C.bs * .5, C.bs * .05, C.bs, C.bs * .04); } else { const d = bits[p.k].width / D; g.drawImage(bits[p.k], -d / 2, -d / 2, d, d); } g.restore();
  }
  for (let i = air.length - 1; i >= 0; i--) if (air[i].done) air.splice(i, 1);
}
loop({ render(_, dt, t) {
  T = t; for (const q of timers.slice()) if ((q.t -= dt) <= 0) { timers.splice(timers.indexOf(q), 1); q.f(); }
  if (S.phase === 'play') { S.t += dt; if (S.i >= 0 && S.i < S.seq.length && S.t > SHOW / Math.sqrt(S.speed) && S.want[S.seq[S.i].p]) { S.want[S.seq[S.i].p] = 0; sfx.shut(); } if (S.i < 0 ? S.t >= 0 : S.t >= BEAT()) turn(); }
  else { for (let i = 0; i < 9; i++) if (S.hold[i] > 0 && (S.hold[i] -= dt) <= 0) { S.want[i] = 0; if (audio.ctx) sfx.shut(); } if (S.phase === 'idle') { S.idleT -= dt; if (S.idleT <= 0) { const k = pick(9); if (!S.want[k]) { S.want[k] = 1; S.herb[k] = pick(8); S.hold[k] = reduced() ? 4 : 1.7; S.jump[k] = 1; B.look = (k % 3) - 1; } S.idleT = reduced() ? 5 : 2.1; } } }
  guest(dt); S.rattle = damp(S.rattle, 0, 3.4, dt); cx.clearRect(0, 0, W, H); drawPot(cx, C.px, C.py, C.ps, { t, heat: POT.heat, hop: POT.hop, tilt: S.rattle * Math.sin(t * 50) * .06 }); steam.draw(cx, dt);
  drawBear(cx, C.bx, C.by, C.bs, { t: B.t, cure: B.cure > .97 ? 1 : B.cure, sneeze: B.sneeze, joy: B.joy, bitter: B.bitter, look: B.look, bowl: B.bowl, eat: B.bowl > 0 ? B.bowl : 0, hop: B.hop });
  const order = []; for (let i = 0; i < 9; i++) { for (let k = 0, n = dt > .02 ? 2 : 1, h = dt / n; k < n; k++) { S.vel[i] = (S.vel[i] + ((S.want[i] ? 1 : 0) - S.open[i]) * (S.want[i] ? 560 : 330) * h) * Math.exp(-(S.want[i] ? 21 : 27) * h); S.open[i] = Math.max(0, S.open[i] + S.vel[i] * h); } S.jump[i] = Math.max(0, S.jump[i] - dt * 2.6); order.push(i); } order.sort((a, b) => S.open[a] - S.open[b]); for (const i of order) drawer(cx, i); drawAir(cx, dt);
} });

/* ---------- 조작 ---------- */
const press = (id, k) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); say(k); }); b.addEventListener('click', (e) => { if (e.detail === 0) say(k); }); };
press('#b-pos', 'p'); press('#b-herb', 'h');
$('#b-go').onclick = $('#b-next').onclick = start; $('#b-stop').onclick = $('#b-back').onclick = stop;
$('#b-less').onclick = () => { S.n = clamp(S.n - 1, 1, NMAX); paint(); }; $('#b-more').onclick = () => { S.n = clamp(S.n + 1, 1, NMAX); paint(); };
$('#b-dual').onclick = () => { S.dual = !S.dual; paint(); };
$('#b-share').onclick = () => { const r = S.res; WL?.share({ title: '약방 서랍', text: `약방 서랍에서 ${phrase(r.n)}까지 거슬러 기억했어요. 같았던 ${MATCH}번 중 ${r.r[0].hit}번을 알아챘어요.` }); };
/* 쉬는 동안: 서랍을 누르거나 훑으면 열리며 약재가 약탕기로 튄다. 곰과 약탕기도 만질 수 있다 */
const SW = [1, 1, 1, -1, -1, -1, 1, -1]; let lastCell = -1;
function touch(e, down) {
  const p = pointIn(cv, e), i = Array.from({ length: 9 }, (_, k) => cell(k)).findIndex(([x, y, w, h]) => p.x > x - 4 && p.x < x + w + 4 && p.y > y - 4 && p.y < y + h + 4); if (!down && i === lastCell) return; lastCell = i;
  if (S.phase !== 'idle') { if (down) { audio.noise({ dur: .04, gain: .05, freq: 900 }); fx.ring(p.x, p.y, { color: '#f6dd92', r: 26, width: 3, life: .3 }); } return; }
  if (i >= 0) { const k = pick(8); S.want[i] = 1; S.open[i] = Math.min(S.open[i], .2); S.herb[i] = k; S.hold[i] = 1.5; S.jump[i] = 1; S.idleT = 2.6; B.look = (i % 3) - 1; SWEET += SW[k]; sfx.open(); haptic(6); toss(i, k); const [x, y, w, h] = cell(i); say2(x + w / 2, y + h * .2, HERB[k], '#fff1cc'); fx.burst(x + w / 2, y + h * .3, { kind: 'chip', colors: HUE[k], n: 7, power: .55 }); return; }
  if (!down) return; if (Math.hypot(p.x - C.bx, p.y - (C.by - C.bs * .7)) < C.bs * 1.25) return sneeze(); if (Math.hypot(p.x - C.px, p.y - (C.py - C.ps * .9)) < C.ps * 1.4) { POT.hop = 1; steam.add(C.px, C.py - C.ps * 1.6, 8, 1.8); return sfx.plop(pick(8)); }
  audio.tone({ freq: 150 + Math.random() * 40, slideTo: 95, dur: .06, gain: .14 }); audio.noise({ dur: .04, gain: .06, freq: 700 }); S.rattle = Math.max(S.rattle, .35); fx.ring(p.x, p.y, { color: '#f6dd92', r: 34, width: 3, life: .35 });
}
cv.addEventListener('pointerdown', (e) => { audio.ensure(); touch(e, true); }); cv.addEventListener('pointermove', (e) => { if (e.buttons) touch(e, false); });
addEventListener('keydown', (e) => { if (e.repeat || S.phase !== 'play') return; const k = e.key.toLowerCase(); if (k === 'a' || k === 'arrowleft' || (!S.dual && k === ' ')) { e.preventDefault(); say('p'); $('#b-pos').classList.add('down'); setTimeout(() => $('#b-pos').classList.remove('down'), 90); } else if (S.dual && (k === 'l' || k === 'arrowright')) { e.preventDefault(); say('h'); $('#b-herb').classList.add('down'); setTimeout(() => $('#b-herb').classList.remove('down'), 90); } else if (k === 'escape') stop(); });
audio.bindMute($('#b-mute')); paint();
window.__lab = { S, B, makeSeq, score, HERB, start, healed };
