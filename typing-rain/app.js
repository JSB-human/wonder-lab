import { loop, fitCanvas, audio, reduced, haptic, $, clamp, damp, rng, lerp } from '../lib/kit.js';
import { toKeys, fromKeys, normalize } from './hangul.js';
import { KO, EN } from './words.js';
const cv = $('#cv'), ctx = cv.getContext('2d'), inp = $('#in'), stage = $('#stage'), WL = window.WonderLab;
const G = { mode: 'idle', lang: localStorage.getItem('wl_typing_lang') || 'ko', score: 0, combo: 0, maxCombo: 0, water: 0, t: 0, lvl: 1, kills: 0, spawn: .3, strokes: 0, good: 0, flash: 0, wave: 0 };
let best = WL?.load()?.['typing-rain']?.best?.score || 0, topSpeed = Number(localStorage.getItem('wl_typing_speed') || 0);
let words = [], fly = [], drops = [], beads = [], pops = [], used = '', prevKeys = '', ghost = '', ghostAt = -999, rest = '', target = null, composing = false, L = null, art = null, T = 0, bars = [], pressed = new Map(), carriage = 0, shown = 0, bell = 0;
const SPR = {};

/* ---------- 소리 ---------- */
let rainGain = null;
function rainLoop() { const c = audio.ensure(); if (!c || rainGain) return; const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { p = p * .86 + (Math.random() * 2 - 1) * .14; d[i] = p * 1.6 + (Math.random() < .0009 ? (Math.random() - .5) * 1.4 : 0); } const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .35; rainGain = c.createGain(); rainGain.gain.value = 0; s.connect(f).connect(rainGain).connect(audio.master); s.start(); }
const pan = (x) => clamp((x / L.w - .5) * 1.3, -.8, .8);
const sfx = {
  key(n) { const v = .85 + Math.random() * .3; audio.noise({ dur: .022, gain: .3, freq: 2900 * v, q: 1.4, pan: clamp((n % 10 - 5) * .06, -.3, .3) }); audio.tone({ freq: 170 * v, dur: .035, gain: .13, slideTo: 90 }); audio.noise({ at: audio.now + .035, dur: .014, gain: .09, freq: 4800 }); },
  ding() { audio.tone({ freq: 2349, dur: .8, gain: .07, send: .3 }); audio.tone({ freq: 4710, dur: .4, gain: .025, send: .3 }); },
  pop(x, n) { const f = 520 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, n)] / 12); audio.tone({ freq: f, slideTo: f * 1.9, dur: .09, gain: .13, pan: pan(x), send: .2 }); audio.noise({ dur: .16, gain: .16, freq: 2600, slideTo: 900, pan: pan(x) }); },
  drip(x) { audio.tone({ freq: 640, slideTo: 210, dur: .16, gain: .2, pan: pan(x), send: .3 }); audio.noise({ dur: .3, gain: .2, band: 'lowpass', freq: 900, slideTo: 260, pan: pan(x) }); },
  thunder() { const t = audio.now + .5 + Math.random() * .6; audio.noise({ at: t, dur: 2.4, gain: .5, band: 'lowpass', freq: 260, slideTo: 60, send: .3 }); audio.noise({ at: t + .25, dur: 1.6, gain: .3, band: 'lowpass', freq: 150 }); },
  back() { audio.noise({ dur: .32, gain: .1, freq: 1300, slideTo: 3200, q: 3 }); audio.tone({ at: audio.now + .3, freq: 130, dur: .06, gain: .2 }); },
  miss() { audio.tone({ freq: 120, dur: .09, gain: .16 }); }
};

/* ---------- 배치와 배경 ---------- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const view = fitCanvas(cv, { ctx, onResize: (w, h) => layout(w, h) });
function fitStage() { const v = window.visualViewport; if (!v) return; stage.style.height = Math.round(v.height) + 'px'; stage.style.transform = v.offsetTop ? `translateY(${v.offsetTop}px)` : ''; }
visualViewport?.addEventListener('resize', fitStage); visualViewport?.addEventListener('scroll', fitStage); fitStage();
function layout(w, h) {
  const compact = h < 520, mob = w <= 760, dock = compact ? 0 : mob ? 66 : 0, desk = compact ? 62 : mob ? 186 : 218, old = L; L = { w, h, compact, mob, desk: desk + dock, sill: h - desk - dock, ks: Math.min(34, (w - 24) / 11.6), fr: mob ? 8 : 20 };
  if (old) for (const q of words) { q.x *= w / old.w; q.y *= L.sill / old.sill; }
  const p = $('#paper'), pw = Math.min(300, w - 40); p.style.width = pw + 'px'; p.style.top = L.sill + (compact ? 6 : 4) + 'px'; L.paper = { x: w / 2, y: L.sill + (compact ? 6 : 4) + 23, w: pw }; paint(); if (!beads.length) for (let i = 0; i < 90; i++) beads.push(bead(true));
}
function bead(any) { const r = 1.5 + Math.random() ** 3 * 8; return { x: Math.random() * (L?.w || 400), y: any ? Math.random() * (L?.sill || 400) : -10, r, v: 0, lim: 6 + Math.random() * 6, grow: Math.random() * .5 }; }
function paint() {
  const { w, h, sill } = L, R = rng(6), bg = sheet(w, sill), g = bg.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, sill); gr.addColorStop(0, '#26384c'); gr.addColorStop(.55, '#51687a'); gr.addColorStop(.82, '#a58b74'); gr.addColorStop(1, '#5a5a62'); g.fillStyle = gr; g.fillRect(0, 0, w, sill);
  for (let k = 0; k < 3; k++) { let x = -30; while (x < w + 30) { const bw = 34 + R() * 90, bh = sill * (.24 + R() * .4) * (1 - k * .2); g.fillStyle = ['#41586b', '#30455a', '#233548'][k]; g.fillRect(x, sill * .97 - bh, bw, bh + 40); for (let q = 0; q < 12; q++) if (R() < .5) { g.fillStyle = R() < .75 ? '#ffcf86' : '#bfe0e6'; g.globalAlpha = .4 + R() * .5; g.fillRect(x + 6 + R() * (bw - 14), sill * .97 - bh + 10 + R() * (bh - 20), 6, 8); g.globalAlpha = 1; } x += bw + 3; } }
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const x = R() * w, y = sill * (.42 + R() * .55), r = 7 + R() * (w < 600 ? 22 : 38), c = ['255,184,92', '255,120,82', '255,214,150', '110,190,190', '240,150,120'][Math.floor(R() * 5)], a = .1 + R() * .26, q = g.createRadialGradient(x, y, r * .2, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.86, `rgba(${c},${a * 1.15})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const tiny = sheet(w / 13, sill / 13), tg = tiny.getContext('2d'); tg.imageSmoothingQuality = 'high'; const mid = sheet(w / 5, sill / 5); mid.getContext('2d').drawImage(bg, 0, 0, mid.width, mid.height); tg.drawImage(mid, 0, 0, tiny.width, tiny.height); for (let k = 1; k < 4; k++) { const o = sheet(tiny.width, tiny.height); o.getContext('2d').drawImage(tiny, 0, 0); tg.globalAlpha = .25; for (const [a, b] of [[k * .6, 0], [-k * .6, 0], [0, k * .6], [0, -k * .6]]) tg.drawImage(o, a, b); tg.globalAlpha = 1; }
  const fog = sheet(w, sill), f = fog.getContext('2d'); f.imageSmoothingQuality = 'high'; f.drawImage(tiny, 0, 0, w, sill); f.fillStyle = 'rgba(190,206,216,.2)'; f.fillRect(0, 0, w, sill); for (let i = 0; i < w * sill / 260; i++) { f.fillStyle = `rgba(255,255,255,${R() * .13})`; f.fillRect(R() * w, R() * sill, 1.4, 1.4); }
  const mist = sheet(w / 2, sill / 2), hole = sheet(w / 2, sill / 2); art = { bg, fog, mist, hole, mid, front: front() }; if (!SPR.bead) { const c = sheet(64, 64), q = c.getContext('2d'); let z = q.createRadialGradient(32, 26, 4, 32, 32, 31); z.addColorStop(0, 'rgba(210,225,235,.12)'); z.addColorStop(.7, 'rgba(40,58,74,.3)'); z.addColorStop(1, 'rgba(12,22,32,.7)'); q.fillStyle = z; q.beginPath(); q.arc(32, 32, 30, 0, 7); q.fill(); z = q.createLinearGradient(0, 30, 0, 62); z.addColorStop(0, 'rgba(255,220,170,0)'); z.addColorStop(1, 'rgba(255,226,186,.75)'); q.fillStyle = z; q.beginPath(); q.arc(32, 32, 27, 0, 7); q.fill(); q.fillStyle = 'rgba(255,255,255,.95)'; q.beginPath(); q.ellipse(22, 19, 6, 4, -.6, 0, 7); q.fill(); SPR.bead = c; }
}
const ROWS = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'], ROWE = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const keyPos = (r, i) => { const s = L.ks * 1.12, n = ROWS[r].length; return [L.w / 2 + (i - (n - 1) / 2) * s + [0, 2, -4][r], L.sill + (L.mob ? 92 : 108) + r * s * .92]; };
function front() { // 창틀, 창턱, 타자기
  const d = Math.min(devicePixelRatio || 1, 2), { w, h, sill, fr, mob, compact } = L, c = sheet(w * d, h * d), g = c.getContext('2d'), R = rng(9); g.scale(d, d); const cx = w / 2;
  const wood = (x, y, W, H, a, b, v) => { const q = v ? g.createLinearGradient(x, 0, x + W, 0) : g.createLinearGradient(0, y, 0, y + H); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, W, H); g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.strokeStyle = 'rgba(40,20,8,.16)'; for (let i = 0; i < (v ? W : H) / 3; i++) { const o = R() * (v ? W : H); g.beginPath(); if (v) { g.moveTo(x + o, y); g.lineTo(x + o + R() * 4 - 2, y + H); } else { g.moveTo(x, y + o); g.bezierCurveTo(x + W * .3, y + o + R() * 5, x + W * .6, y + o - R() * 5, x + W, y + o); } g.stroke(); } g.restore(); };
  g.shadowColor = 'rgba(10,14,20,.6)'; g.shadowBlur = 14 * d; wood(0, 0, fr, sill, '#5a3c28', '#7d573a', 1); wood(w - fr, 0, fr, sill, '#6b4830', '#4a3020', 1); g.shadowBlur = 0; if (!mob) { wood(0, 0, w, 14, '#4a3020', '#6f4c32'); }
  g.shadowColor = 'rgba(8,10,16,.55)'; g.shadowBlur = 16 * d; wood(0, sill, w, h - sill, '#a0714a', '#573620'); g.shadowBlur = 0; g.fillStyle = 'rgba(255,226,180,.35)'; g.fillRect(0, sill, w, 2); const lamp = g.createRadialGradient(cx + w * .3, sill, 10, cx + w * .3, sill, w * .6); lamp.addColorStop(0, 'rgba(255,196,110,.32)'); lamp.addColorStop(1, 'rgba(20,14,20,.32)'); g.fillStyle = lamp; g.fillRect(0, sill, w, h - sill);
  const pw = L.paper.w, py = sill + (compact ? 6 : 4), rl = Math.min(w - 16, pw + 90);
  if (!compact) { const bw = Math.min(w - 12, L.ks * 12.6), by = sill + 62, bb = by + (mob ? 124 : 150); g.shadowColor = 'rgba(20,8,0,.55)'; g.shadowBlur = 22 * d; g.shadowOffsetY = 8 * d; const q = g.createLinearGradient(0, by, 0, bb); q.addColorStop(0, '#9dc0b2'); q.addColorStop(.25, '#78a395'); q.addColorStop(1, '#4c7468'); g.fillStyle = q; g.beginPath(); g.moveTo(cx - bw * .43, by); g.lineTo(cx + bw * .43, by); g.quadraticCurveTo(cx + bw * .47, by, cx + bw * .5, by + 34); g.lineTo(cx + bw * .5, bb - 10); g.quadraticCurveTo(cx + bw * .5, bb, cx + bw * .47, bb); g.lineTo(cx - bw * .47, bb); g.quadraticCurveTo(cx - bw * .5, bb, cx - bw * .5, bb - 10); g.lineTo(cx - bw * .5, by + 34); g.quadraticCurveTo(cx - bw * .47, by, cx - bw * .43, by); g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(cx - bw * .42, by + 2, bw * .84, 2); g.fillStyle = '#2f3b3a'; g.beginPath(); g.roundRect(cx - bw * .3, by - 3, bw * .6, 22, 8); g.fill(); for (const s of [-1, 1]) { g.fillStyle = '#26302f'; g.beginPath(); g.arc(cx + s * bw * .36, by + 11, 14, 0, 7); g.fill(); g.fillStyle = '#b0482f'; g.beginPath(); g.arc(cx + s * bw * .36, by + 11, 8, 0, 7); g.fill(); g.fillStyle = '#26302f'; g.beginPath(); g.arc(cx + s * bw * .36, by + 11, 3, 0, 7); g.fill(); } }
  const ry = py + 44, q = g.createLinearGradient(0, ry, 0, ry + 20); q.addColorStop(0, '#4b4a4d'); q.addColorStop(.4, '#2a292c'); q.addColorStop(1, '#141316'); if (!compact) { g.fillStyle = q; g.beginPath(); g.roundRect(cx - rl / 2, ry, rl, 20, 8); g.fill(); for (const s of [-1, 1]) { g.fillStyle = '#d2cbb8'; g.beginPath(); g.roundRect(cx + s * rl / 2 - 7, ry - 3, 14, 26, 5); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 4; i++) g.fillRect(cx + s * rl / 2 - 7, ry + 1 + i * 5, 14, 1.5); } }
  g.shadowColor = 'rgba(20,10,0,.4)'; g.shadowBlur = 9 * d; g.fillStyle = '#f6efdf'; g.fillRect(cx - pw / 2, py, pw, compact ? 48 : 46); g.shadowBlur = 0; g.fillStyle = 'rgba(120,95,60,.1)'; for (let i = 0; i < 60; i++) g.fillRect(cx - pw / 2 + R() * pw, py + R() * 46, 5 * R(), 1); g.fillStyle = 'rgba(176,72,47,.28)'; g.fillRect(cx - pw / 2 + 18, py, 1, 46);
  if (!compact) { g.fillStyle = 'rgba(30,20,10,.22)'; g.fillRect(cx - pw / 2, py + 41, pw, 5); }
  return c;
}

/* ---------- 단어 ---------- */
function pickWord() {
  const P = G.lang === 'ko' ? KO : EN, l = G.lvl, w = l < 3 ? [1, .12, 0, 0] : l < 5 ? [.7, .7, .15, 0] : l < 8 ? [.35, .8, .5, .1] : [.2, .6, .8, .3 + Math.min(.4, (l - 8) * .06)]; let r = Math.random() * w.reduce((a, b) => a + b), t = 0; while ((r -= w[t]) > 0 && t < 3) t++;
  const on = words.filter((q) => !q.dead), free = P[t].filter((s) => { const k = toKeys(s); return !on.some((q) => q.k.startsWith(k) || k.startsWith(q.k)); }), soft = free.filter((s) => !on.some((q) => q.k[0] === toKeys(s)[0])); const from = soft.length ? soft : free; return from[Math.floor(Math.random() * from.length)];
}
function spawnWord() {
  const s = pickWord(); if (!s) return; const fs = L.mob ? 21 : 25; ctx.font = `700 ${fs}px "Gowun Batang", serif`; const tw = ctx.measureText(s).width, w = Math.min(L.w - L.fr * 2 - 8, tw + 38), m = L.fr + w / 2 + 6; let bx = L.w / 2, bd = -1; const seen = words.filter((q) => !q.dead && q.y < 170);
  for (let i = 0; i < 14; i++) { const lo = L.mob ? m : Math.max(m, 250 + w / 2), hi = L.mob ? L.w - m : L.w - Math.max(m, 150 + w / 2), x = lo + Math.random() * (hi - lo), d = Math.min(...seen.map((q) => Math.abs(q.x - x) - (q.w + w) / 2 + q.y * .55), 999); if (d > bd) { bd = d; bx = x; } }
  const life = Math.max(5.4, 13 - G.lvl * .62) * (1 + s.length * .035), r = Math.random(), gold = G.mode === 'play' && G.water > 0 && r < .07, bolt = G.mode === 'play' && G.lvl > 2 && !gold && r < .11;
  words.push({ s, k: toKeys(s), x: bx, y: -28, w, tw, fs: fs * Math.min(1, (w - 30) / tw), v: (L.sill + 28) / life * (.9 + Math.random() * .2), p: Math.random() * 9, t: 0, gold, bolt, wob: 0, n: 0 });
}
const mult = () => Math.min(8, Math.max(1, G.combo));
function kill(q, chain) {
  q.dead = .001; if (!chain) { G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); G.good += q.k.length; }
  const pt = 100 * mult(); if (G.mode === 'play') { G.score += pt; G.kills++; } q.pt = pt; [...q.s].forEach((c, i, a) => fly.push({ c, t: -i * .018, q, x0: L.paper.x + (i - (a.length - 1) / 2) * 18, off: (i - (a.length - 1) / 2) * q.fs * .8 })); if (!chain) { sfx.ding(); carriage = 0; bell = 1; }
}
function burst(q) {
  q.gone = true; sfx.pop(q.x, G.combo - 1); haptic(12); pops.push({ x: q.x, y: q.y, t: 0, s: q.gold ? '햇살, 물이 줄었어요' : `+${q.pt}`, big: q.gold || G.combo >= 8 }); const n = reduced() ? 8 : 24 + Math.min(16, G.combo * 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 260; drops.push({ x: q.x + (Math.random() - .5) * q.w * .8, y: q.y + (Math.random() - .5) * 26, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, r: 1.5 + Math.random() * 4.5, t: 0 }); } wipe(q.x, q.y, 34 + q.w * .2);
  if (q.gold) { G.water = Math.max(0, G.water - 1); } if (q.bolt) { G.flash = 1; sfx.thunder(); words.filter((z) => !z.dead).forEach((z) => kill(z, true)); } hud();
}
function wipe(x, y, r) { x /= 2; y /= 2; r /= 2; const g = art.hole.getContext('2d'), q = g.createRadialGradient(x, y, r * .3, x, y, r); q.addColorStop(0, 'rgba(0,0,0,.95)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }

/* ---------- 입력: 글쇠 차례로만 비교하므로 조합을 끊지 않는다 ---------- */
function read() {
  const all = normalize(inp.value, G.lang); const now = performance.now(), base = now - ghostAt < 60 && ghost.length > prevKeys.length ? ghost : prevKeys; let i = 0; while (i < all.length && all[i] === base[i]) i++; const fresh = all.length - i;
  if (prevKeys.length > all.length && prevKeys.startsWith(all)) { ghost = prevKeys; ghostAt = now; } // 입력기가 글자를 넘기는 사이 잠깐 짧아지는 것은 지운 게 아니다
  prevKeys = all;
  if (!all.startsWith(used)) used = all.slice(0, Math.min(used.length, all.length)); // 이미 쓴 글자까지 지웠을 때
  rest = all.slice(used.length).replace(/^ +/, '');
  if (fresh > 0) { audio.ensure(); rainLoop(); for (let k = 0; k < Math.min(3, fresh); k++) strike(all[all.length - 1 - k]); if (rest) { if (G.mode === 'idle' || G.mode === 'play') G.strokes += [...all.slice(i)].filter((c) => c !== ' ' || rest.includes(' ')).length; } }
  match();
}
function match() {
  if (!rest) { target = null; show(); return; } const c = words.filter((q) => !q.dead && q.k.startsWith(rest)).sort((a, b) => b.y - a.y); target = c.includes(target) ? target : c[0] || null; words.forEach((q) => { q.n = q === target ? rest.length : 0; });
  const hit = c.find((q) => q.k === rest); if (hit) { used = prevKeys; rest = ''; target = null; if (G.mode === 'idle') begin(hit); kill(hit); show(); hud(); trim(); return; }
  if (rest.endsWith(' ') && !target) discard(); show();
}
function discard() { used = prevKeys; rest = ''; target = null; words.forEach((q) => { q.n = 0; }); if (G.mode === 'play') { G.combo = 0; sfx.miss(); hud(); } show(); trim(); }
function trim() { setTimeout(() => { if (composing || rest || inp.value.length < 24) return; inp.value = ''; used = prevKeys = ''; }, 0); }
function show() { const o = $('#typed'); o.textContent = fromKeys(rest); $('#paper').classList.toggle('bad', !!rest && !target); }
function strike(k) { const r = (G.lang === 'ko' ? ROWS : ROWE).findIndex((s) => s.includes(k)), i = r < 0 ? 4 : (G.lang === 'ko' ? ROWS : ROWE)[r].indexOf(k); pressed.set(`${Math.max(0, r)}-${i}`, 1); bars.push({ t: 0, a: (i - 4.5) * .13 }); carriage++; sfx.key(i); }
inp.addEventListener('compositionstart', () => { composing = true; }); inp.addEventListener('compositionend', () => { composing = false; read(); trim(); }); inp.addEventListener('input', read);
inp.addEventListener('keydown', (e) => { if (e.key === 'Escape' && G.mode === 'play') { finish(true); return; } if (e.key !== 'Enter') return; e.preventDefault(); if (G.mode === 'over') { if (performance.now() - G.endAt > 900) again(); return; } if (rest) discard(); });
addEventListener('keydown', (e) => { if (document.activeElement !== inp && e.target.tagName !== 'BUTTON' && (e.key.length === 1 || e.key === 'Process') && !e.ctrlKey && !e.metaKey && G.mode !== 'over') inp.focus(); });
inp.addEventListener('focus', () => { if (G.mode === 'idle' && matchMedia('(pointer: coarse)').matches) begin(); }); document.fonts.ready.then(() => { if (!matchMedia('(pointer: coarse)').matches && G.mode === 'idle') inp.focus({ preventScroll: true }); });

/* ---------- 판 ---------- */
function clearText() { inp.value = ''; used = prevKeys = rest = ''; target = null; show(); }
function begin(keep) { document.body.classList.add('playing'); document.body.classList.remove('over'); document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); Object.assign(G, { mode: 'play', score: 0, combo: 0, maxCombo: 0, water: 0, t: 0, lvl: 1, kills: 0, spawn: .5, strokes: keep ? keep.k.length : 0, good: 0, wave: 0 }); words = words.filter((q) => q === keep || q.y < L.sill * .5); if (!keep) { words = []; clearText(); } audio.ensure(); rainLoop(); $('#sheet').hidden = true; hud(); }
function again() { words = []; clearText(); begin(); inp.focus({ preventScroll: true }); sfx.back(); }
function rate() { return G.t > 1 ? Math.round(G.good / G.t * 60) : 0; }
function finish(quit) {
  G.mode = 'over'; document.body.classList.add('over'); G.endAt = performance.now(); document.body.classList.remove('playing'); clearText(); inp.blur(); sfx.back(); if (!quit) sfx.thunder(); const isBest = G.score > best; best = Math.max(best, G.score); if (G.score > 0) WL?.record({ score: G.score }, (b, c) => c.score > b.score);
  const r = rate(), acc = G.strokes ? Math.min(100, Math.round(G.good / G.strokes * 100)) : 0; if (G.t > 20 && r > topSpeed) { topSpeed = r; localStorage.setItem('wl_typing_speed', r); }
  $('#r-title').textContent = quit ? '여기까지 쳤습니다' : '창틀에 물이 넘쳤어요'; $('#r-score').textContent = G.score.toLocaleString('ko-KR'); $('#r-list').innerHTML = [['타수', `${r}타/분`], ['정확도', `${acc}%`], ['터뜨린 단어', `${G.kills}개`], ['최고 연속', `${G.maxCombo}번`]].map(([a, b]) => `<div><dt>${a}</dt><dd class="k-num">${b}</dd></div>`).join('');
  $('#r-note').textContent = `${isBest && G.score ? '지금까지 중 가장 높은 점수예요. ' : `내 최고 점수는 ${best.toLocaleString('ko-KR')}점입니다. `}타수는 맞힌 단어의 ${G.lang === 'ko' ? '두벌식 ' : ''}글쇠 수를 전체 시간으로 나눈 값이에요.`; $('#sheet').hidden = false; $('#live').textContent = `끝. ${G.score}점, 분당 ${r}타, 정확도 ${acc}%`; G.last = { r, acc }; hud();
}
function hud() { $('#score').textContent = G.score.toLocaleString('ko-KR'); $('#combo').textContent = G.combo > 1 ? `${G.combo}연속 ×${mult()}` : ''; $('#best').textContent = G.mode === 'play' ? `${G.lvl}번째 빗줄기` : best ? `최고 ${best.toLocaleString('ko-KR')}점` : ''; }
function setLang(l) { G.lang = l; localStorage.setItem('wl_typing_lang', l); $('#b-lang').textContent = l === 'ko' ? '영문으로' : '한글로'; words = []; clearText(); G.spawn = 0; $('#lead').textContent = l === 'ko' ? '창문에 흐르는 단어를 그대로 쳐 보세요. 한 단어를 다 치면 바로 시작합니다.' : '영어 단어를 그대로 치면 시작합니다. 대소문자는 가리지 않아요.'; }
$('#b-start').onclick = () => { begin(); inp.focus({ preventScroll: true }); }; $('#b-again').onclick = again; $('#b-home').onclick = () => { document.body.classList.remove('over'); $('#sheet').hidden = true; G.mode = 'idle'; G.lvl = 1; G.water = 0; G.combo = 0; words = []; hud(); }; $('#b-lang').onclick = () => { setLang(G.lang === 'ko' ? 'en' : 'ko'); if (!matchMedia('(pointer: coarse)').matches) inp.focus(); }; $('#b-share').onclick = () => WL?.share({ title: '비 오는 날의 타자기', text: `비 오는 날의 타자기 ${G.score.toLocaleString('ko-KR')}점, 분당 ${G.last.r}타, 정확도 ${G.last.acc}%` }); audio.bindMute($('#b-mute'));

/* ---------- 시간 ---------- */
function step(dt) {
  T += dt; const play = G.mode === 'play'; if (play) { G.t += dt; const l = 1 + Math.floor(G.kills / 8); if (l > G.lvl) { G.lvl = l; G.wave = 1; G.flash = .6; sfx.thunder(); G.spawn = 1.5; hud(); $('#live').textContent = `${l}번째 빗줄기`; } }
  if (rainGain) rainGain.gain.setTargetAtTime(G.mode === 'over' ? .1 : .13 + Math.min(.2, G.lvl * .02), audio.now, .6);
  if (G.mode !== 'over' && (G.spawn -= dt) <= 0) { const live = words.filter((q) => !q.dead).length; if (live < (play ? 9 : 4)) spawnWord(); G.spawn = play ? Math.max(.95, 2.7 - G.lvl * .16) * (.8 + Math.random() * .4) : live < 3 ? .35 : 2.1; if (!play && T < 2.5) words[words.length - 1].y = 40 + live * 90; if (play && !live) G.spawn = .5; }
  const floor = L.sill - G.water * (L.compact ? 6 : 10);
  for (const q of words) { q.t += dt; if (q.dead) { q.dead += dt; if (q.dead > .17 && !q.gone) burst(q); continue; } q.wob = damp(q.wob, q.n ? 1 : 0, 12, dt); const slip = .55 + .9 * (.5 + .5 * Math.sin(q.t * 1.7 + q.p)) ** 2; q.y += q.v * slip * 1.08 * dt * (G.mode === 'over' ? .4 : 1); q.x += Math.sin(q.t * .9 + q.p) * 5 * dt; wipe(q.x, q.y - 6, q.w * .36);
    if (q.y > floor - 14) { q.gone = true; if (play) { G.water++; G.combo = 0; sfx.drip(q.x); haptic(30); G.slosh = 1; if (q === target) { used = prevKeys; rest = ''; target = null; show(); } hud(); for (let i = 0; i < 16; i++) drops.push({ x: q.x + (Math.random() - .5) * q.w, y: floor, vx: (Math.random() - .5) * 200, vy: -80 - Math.random() * 180, r: 2 + Math.random() * 3, t: 0 }); if (G.water >= 5) finish(); } } }
  words = words.filter((q) => !q.gone);
  for (const b of beads) { b.r += b.grow * dt * (G.lvl > 4 ? 1.4 : .7); if (b.r > b.lim) { b.v = damp(b.v, 90 + b.r * 14, 1.2, dt); b.y += b.v * dt; b.x += Math.sin(b.y * .06 + b.lim) * .5; wipe(b.x, b.y, b.r * 1.5); b.r -= dt * .6; for (const o of beads) if (o !== b && o.r < b.r && Math.abs(o.x - b.x) < b.r && Math.abs(o.y - b.y) < b.r + 4) { b.r = Math.min(13, b.r + o.r * .12); Object.assign(o, bead(true), { r: .5 }); } } if (b.y > L.sill + 10) Object.assign(b, bead(true), { r: .6, v: 0 }); }
  for (const f of fly) f.t += dt; fly = fly.filter((f) => f.t < .17); for (const d of drops) { d.t += dt; d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } drops = drops.filter((d) => d.t < 1.1 && d.y < L.sill); if (drops.length > 260) drops.splice(0, drops.length - 260);
  for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1); for (const b of bars) b.t += dt * 11; bars = bars.filter((b) => b.t < 1); for (const [k, v] of pressed) { if (v - dt * 7 <= 0) pressed.delete(k); else pressed.set(k, v - dt * 7); }
  G.flash = Math.max(0, G.flash - dt * 1.4); G.wave = Math.max(0, G.wave - dt * .45); G.slosh = Math.max(0, (G.slosh || 0) - dt * .7); bell = Math.max(0, bell - dt * 2); shown = damp(shown, G.water, 5, dt);
  if ((G.fogT = (G.fogT || 0) + dt) > .12) { G.fogT = 0; const g = art.hole.getContext('2d'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.045)'; g.fillRect(0, 0, art.hole.width, art.hole.height); g.globalCompositeOperation = 'source-over'; }
}

/* ---------- 그리기 ---------- */
function blob(g, q, w, h) { const a = Math.sin(q.t * 3 + q.p) * 1.6, b = q.wob * Math.sin(q.t * 26) * 1.6, x = q.x, y = q.y; g.beginPath(); g.moveTo(x - w / 2, y + a); g.bezierCurveTo(x - w / 2 - 1, y - h * .56 + b, x - w * .3, y - h * .6, x, y - h * .56 - a * .5); g.bezierCurveTo(x + w * .3, y - h * .6, x + w / 2 + 1, y - h * .52 - b, x + w / 2, y - a); g.bezierCurveTo(x + w / 2, y + h * .5, x + w * .28, y + h * .6 + a, x, y + h * .62); g.bezierCurveTo(x - w * .28, y + h * .6 - a, x - w / 2, y + h * .52, x - w / 2, y + a); g.closePath(); }
function drawWord(g, q) {
  const h = L.mob ? 42 : 48, near = clamp((q.y / L.sill - .66) / .34); g.save(); if (q.dead) { const s = 1 + q.dead * .8; g.translate(q.x, q.y); g.scale(s, s); g.translate(-q.x, -q.y); }
  g.fillStyle = 'rgba(8,14,22,.3)'; g.save(); g.translate(2, 5); blob(g, q, q.w, h); g.fill(); g.restore(); blob(g, q, q.w, h); g.save(); g.clip();
  const m = art.mid, sw = q.w * 1.5 / L.w * m.width, sh = m.height * .5, sx = clamp(q.x / L.w * m.width - sw / 2, 0, m.width - sw), sy = clamp(q.y / L.sill * m.height * .6, 0, m.height - sh); g.save(); g.translate(q.x, q.y); g.scale(-1, -1); g.drawImage(m, sx, sy, sw, sh, -q.w / 2 - 4, -h * .75, q.w + 8, h * 1.5); g.restore();
  g.fillStyle = q.gold ? 'rgba(148,92,18,.55)' : q.bolt ? 'rgba(50,54,110,.6)' : `rgba(${lerp(18, 96, near)},${lerp(30, 34, near)},${lerp(44, 30, near)},.55)`; g.fillRect(q.x - q.w, q.y - h, q.w * 2, h * 2); const r = g.createLinearGradient(0, q.y - h * .6, 0, q.y + h * .62); r.addColorStop(0, 'rgba(6,12,20,.55)'); r.addColorStop(.35, 'rgba(6,12,20,0)'); r.addColorStop(.72, 'rgba(255,226,180,0)'); r.addColorStop(1, q.gold ? 'rgba(255,220,130,.95)' : 'rgba(255,232,200,.6)'); g.fillStyle = r; g.fillRect(q.x - q.w, q.y - h, q.w * 2, h * 2); g.restore();
  g.lineWidth = q === target ? 2.4 : 1.1; g.strokeStyle = q === target ? '#ffce7a' : 'rgba(235,244,250,.5)'; blob(g, q, q.w, h); g.stroke(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(q.x - q.w * .36, q.y - h * .34, Math.min(11, q.w * .08), 3, -.25, 0, 7); g.fill();
  if (!q.dead) { g.font = `700 ${q.fs}px "Gowun Batang", serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; const tw = g.measureText(q.s).width, x = q.x - tw / 2; g.fillStyle = '#fffaf0'; g.fillText(q.s, x, q.y + 1); if (q.n) { let k = 0, i = 0, frac = 0; const cs = [...q.s]; for (; i < cs.length; i++) { const l = toKeys(cs[i]).length; if (k + l > q.n) { frac = (q.n - k) / l; break; } k += l; } const wd = g.measureText(cs.slice(0, i).join('')).width + (i < cs.length ? g.measureText(cs[i]).width * frac : 0); g.save(); g.beginPath(); g.rect(x - 2, q.y - h, wd + 2, h * 2); g.clip(); g.fillStyle = '#ffc766'; g.fillText(q.s, x, q.y + 1); g.restore(); } } g.restore();
}
function render(_, dt) {
  if (!art) return; step(Math.min(dt, .05)); const { w, h, sill } = L, g = ctx; g.drawImage(art.bg, 0, 0); if (G.flash > 0) { g.fillStyle = `rgba(210,225,255,${G.flash * (reduced() ? .08 : .3)})`; g.fillRect(0, 0, w, sill); }
  if (!reduced()) { g.strokeStyle = 'rgba(210,225,235,.2)'; g.lineWidth = 1; g.beginPath(); const n = 40 + G.lvl * 8; for (let i = 0; i < n; i++) { const s = 700 + (i * 37 % 300), y = (T * s + i * 173) % (sill + 80) - 40, x = (i * 97.3 % w) - y * .05; g.moveTo(x, y); g.lineTo(x - 1.6, y + 24); } g.stroke(); }
  const mg = art.mist.getContext('2d'); mg.globalCompositeOperation = 'copy'; mg.drawImage(art.fog, 0, 0, art.mist.width, art.mist.height); mg.globalCompositeOperation = 'destination-out'; mg.drawImage(art.hole, 0, 0); g.drawImage(art.mist, 0, 0, w, sill); for (const b of beads) { const s = b.r * 2; g.drawImage(SPR.bead, b.x - b.r, b.y - b.r * (1 + b.v * .002), s, s * (1 + b.v * .0035)); }
  for (const q of words) drawWord(g, q); g.fillStyle = 'rgba(220,234,244,.8)'; for (const d of drops) g.drawImage(SPR.bead, d.x - d.r, d.y - d.r, d.r * 2.2, d.r * 2.2);
  if (shown > .03) { const top = sill - shown * (L.compact ? 6 : 10), a = 2 + (G.slosh || 0) * 6; g.fillStyle = shown > 3.5 ? 'rgba(150,104,96,.55)' : 'rgba(96,136,158,.6)'; g.beginPath(); g.moveTo(0, sill); for (let x = 0; x <= w; x += 12) g.lineTo(x, top + Math.sin(x * .021 + T * 2.6) * a * .5 + Math.sin(x * .05 - T * 3.4) * a * .3); g.lineTo(w, sill); g.fill(); g.strokeStyle = 'rgba(240,248,252,.75)'; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, top + Math.sin(x * .021 + T * 2.6) * a * .5 + Math.sin(x * .05 - T * 3.4) * a * .3); g.stroke(); }
  g.drawImage(art.front, 0, 0, w, h);
  if (!L.compact) { for (const b of bars) { const k = Math.sin(b.t * Math.PI), x0 = L.paper.x + b.a * 160, y0 = sill + 74; g.strokeStyle = '#c9c4b4'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(L.paper.x + b.a * 160 * (1 - k), y0 - k * 34); g.stroke(); }
    const R = G.lang === 'ko' ? ROWS : ROWE; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let r = 0; r < 3; r++) for (let i = 0; i < R[r].length; i++) { const [x, y0] = keyPos(r, i), p = pressed.get(`${r}-${i}`) || 0, s = L.ks * .46, y = y0 + p * 4; g.fillStyle = 'rgba(14,26,24,.5)'; g.beginPath(); g.arc(x + 1, y0 + 5, s, 0, 7); g.fill(); g.fillStyle = '#d8d0bc'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = p ? '#b0482f' : '#2c2a2e'; g.beginPath(); g.arc(x, y, s * .84, 0, 7); g.fill(); g.fillStyle = '#f3ebdc'; g.font = `700 ${Math.max(12, s * .92)}px "Gowun Batang", serif`; g.fillText(R[r][i], x, y + 1); } }
  for (const f of fly) { if (f.t < 0) continue; const k = clamp(f.t / .15), x = lerp(f.x0, f.q.x + f.off, k), y = lerp(L.paper.y, f.q.y, k) - Math.sin(k * 3.14) * 22; g.font = `800 ${lerp(24, 29, k)}px "Nanum Myeongjo", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(20,20,26,.7)'; g.lineWidth = 4; g.strokeText(f.c, x, y); g.fillStyle = '#ffe2a4'; g.fillText(f.c, x, y); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (const p of pops) { g.globalAlpha = clamp((1 - p.t) * 3); g.font = `800 ${p.big ? 26 : 21}px "Nanum Myeongjo", serif`; g.strokeStyle = 'rgba(16,24,34,.75)'; g.lineWidth = 4; const y = p.y - p.t * 34, x = clamp(p.x, 90, w - 90); g.strokeText(p.s, x, y); g.fillStyle = '#ffe2a4'; g.fillText(p.s, x, y); } g.globalAlpha = 1;
  if (G.wave > 0 && G.lvl > 1) { g.globalAlpha = Math.min(1, G.wave * 2.4); g.font = `700 ${L.mob ? 23 : 32}px "Gowun Batang", serif`; g.strokeStyle = 'rgba(16,24,34,.7)'; g.lineWidth = 5; g.strokeText('빗줄기가 굵어집니다', w / 2, sill * .3); g.fillStyle = '#f7efe0'; g.fillText('빗줄기가 굵어집니다', w / 2, sill * .3); g.globalAlpha = 1; }
}
setLang(G.lang); hud(); loop({ render }); addEventListener('blur', () => { composing = false; });
window.__lab = { G, get words() { return words.filter((q) => !q.dead).map((q) => ({ s: q.s, k: q.k, y: q.y })); }, get rest() { return rest; }, toKeys, fromKeys, normalize, put(s) { words.forEach((q) => { q.gone = true; }); spawnWord(); const q = words[words.length - 1]; q.s = s; q.k = toKeys(s); q.gone = false; q.dead = 0; q.y = 40; }, layout: () => L };
