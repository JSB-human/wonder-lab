import { $, clamp, lerp, rng, reduced, fitCanvas, pointIn, audio, loop, haptic } from '../lib/kit.js';

/* ---------- 쇠막대 17개: 가운데가 가장 낮은 도, 좌우로 번갈아 높아진다 ---------- */
const MIDI = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 86, 88]; // 도4 ~ 미6
const NAME = ['도', '레', '미', '파', '솔', '라', '시']; const nm = (n) => NAME[n % 7];
const KEYS = 'asdfghjkl;qwertyu';
const N = 17, slotOf = (n) => 8 + (n % 2 ? -1 : 1) * Math.ceil(n / 2), noteAt = Array(N); for (let n = 0; n < N; n++) noteAt[slotOf(n)] = n;

/* ---------- 악보: 소문자는 4옥타브, 대문자는 5옥타브, ' 를 붙이면 6옥타브. 숫자는 반 박 단위 길이 ---------- */
const parse = (s) => { let t = 0; const out = []; for (const w of s.trim().split(/\s+/)) { const m = w.match(/^([-+a-gA-G']+?)(\d*)$/); if (!m) continue; const d = +(m[2] || 1) / 2; for (const q of m[1].split('+')) if (q !== '-') { const i = 'cdefgab'.indexOf(q[0].toLowerCase()); out.push({ t, n: i + (q[0] < 'a' ? 7 : 0) + (q.includes("'") ? 7 : 0) }); } t += d; } return { out, t }; };
const CH = { C: ['c', 'g', 'e'], F: ['f', 'C', 'a'], G: ['g', 'D', 'b'], a: ['a', 'E', 'C'], e: ['e', 'b', 'g'], D: ['d', 'a', 'f'] };
const accomp = (chords, bar) => { let s = ''; for (const c of chords.replace(/\s/g, '')) { const k = c === '-' ? null : CH[c]; s += !k ? `-${bar * 2} ` : bar === 2 ? `${k[0]}2 ${k[2]}2 ` : bar === 3 ? `${k[0]}2 ${k[2]}2 ${k[1]}2 ` : `${k[0]}2 ${k[2]}2 ${k[1]}2 ${k[2]}2 `; } return s; };
const song = (name, by, bpm, mel, acc, lead = 0) => { const m = parse(mel), a = parse((lead ? `-${lead * 2} ` : '') + acc), ev = m.out.map((e) => ({ ...e, k: 0 })); for (const e of a.out) if (e.t < m.t && !ev.some((x) => x.t === e.t && x.n === e.n)) ev.push({ ...e, k: 1 }); ev.sort((x, y) => x.t - y.t || x.k - y.k); return { name, by, bpm, ev, len: m.t }; };
const SONGS = [
  song('작은 별', '18세기 프랑스 전래 선율', 96, 'C2 C2 G2 G2 A2 A2 G4 F2 F2 E2 E2 D2 D2 C4 G2 G2 F2 F2 E2 E2 D4 G2 G2 F2 F2 E2 E2 D4 C2 C2 G2 G2 A2 A2 G4 F2 F2 E2 E2 D2 D2 C4', accomp('CCFC FCGC CFCG CFCG CCFC FCGC', 2)),
  song('아리랑', '경기 지방 전래 민요', 92, 'g3 a1 g1 a1 C3 D1 C1 D1 E2 D1 E1 C1 a1 g3 a1 g1 a1 C3 D1 C1 D1 E1 D1 C1 a1 g1 a1 C3 D1 C2 C6 G4 G2 G2 E2 D2 E2 D1 E1 C1 a1 g3 a1 g1 a1 C3 D1 C1 D1 E1 D1 C1 a1 g1 a1 C3 D1 C2 C6', 'c6 e4 g2 c4 e2 c4 e2 c6 c2 e2 a2 c4 e2 c2 e2 g2 e6 c4 e2 c6 c4 e2 c6 c2 e2 a2 c4 e2 c2 e2 g2'),
  song('환희의 송가', '베토벤, 교향곡 9번 (1824)', 112, 'E2 E2 F2 G2 G2 F2 E2 D2 C2 C2 D2 E2 E3 D1 D4 E2 E2 F2 G2 G2 F2 E2 D2 C2 C2 D2 E2 D3 C1 C4 D2 D2 E2 C2 D2 E1 F1 E2 C2 D2 E1 F1 E2 D2 C2 D2 g4 E2 E2 F2 G2 G2 F2 E2 D2 C2 C2 D2 E2 D3 C1 C4', accomp('CG aG CGGC GGGe CGCC', 4).replace(/^/, '')),
  song('자장가', '브람스, 작품 49-4 (1868)', 84, "E1 E1 G3 E1 E2 G4 E1 G1 C'2 B3 A1 A2 G2 D1 E1 F2 D2 D1 E1 F4 D1 F1 B1 A1 G2 B2 C'4 C1 C1 C'4 A1 F1 G4 E1 C1 F2 G2 A2 G4 C1 C1 C'4 A1 F1 G4 E1 C1 F2 E2 D2 C6", accomp('CCGCGGGCFCGCFCGC', 3), 1),
  song('어메이징 그레이스', '찬송가 선율 「뉴 브리튼」 (1829)', 88, 'g2 C4 E1 C1 E4 D2 C4 a2 g4 g2 C4 E1 C1 E4 D2 G6 G4 E2 G4 E1 C1 E4 D2 C4 a2 g4 g2 C4 E1 C1 E4 D2 C6', accomp('CCFCCGGCCCFCCGC', 3), 1),
  song('캐논', '파헬벨 (17세기 말), 다장조로 옮김', 76, "E'4 D'4 C'4 B4 A4 G4 A4 B4 C'4 B4 A4 G4 F4 E4 F4 D4 E1 G1 C'1 G1 D1 G1 B1 G1 C1 E1 A1 E1 b1 E1 G1 E1 a1 C1 F1 C1 g1 C1 E1 C1 a1 C1 F1 C1 b1 D1 G1 D1 C4", 'c4 g4 a4 e4 f4 c4 f4 g4 c2 e2 g2 b2 a2 C2 e2 g2 f2 a2 c2 e2 f2 a2 g2 b2 c4 g4 a4 e4 f4 c4 f4 g4 c+e+g4')
];

/* ---------- 소리 ---------- */
const VOICES = [
  // [진동비, 세기, 60dB 줄어드는 시간]. 한쪽이 고정된 막대: 1, 6.27, 17.55
  { name: '칼림바', len: 3, oct: 0, modes: [[1, 1, 2.6], [2, 0.09, 1.1], [6.267, 0.17, 0.3], [17.55, 0.035, 0.07]], knock: 0.5, send: 0.3 },
  { name: '오르골', len: 3.4, oct: 12, modes: [[1, 1, 3], [2.0, 0.12, 1.4], [6.267, 0.12, 0.7], [1.0025, 0.3, 3]], knock: 0.12, send: 0.55 },
  { name: '전기 피아노', len: 3, oct: 0, modes: [[1, 1, 2.4], [2, 0.26, 1.6], [3, 0.09, 0.9], [7.1, 0.10, 0.22]], knock: 0.1, send: 0.3 }
];
export function render(v, n, sr) {
  const V = VOICES[v], f = 440 * 2 ** ((MIDI[n] + V.oct - 69) / 12), len = Math.floor(sr * V.len), o = new Float32Array(len), r = rng(n + 31 * v), dec = clamp(Math.sqrt(261.6 / f), 0.45, 1.1);
  for (const [q, a, t60] of V.modes) { const w = 2 * Math.PI * f * q / sr; if (w > 2.4) continue; const k = Math.exp(-6.9 / (t60 * dec * sr)), c = 2 * Math.cos(w) * k, k2 = k * k; let x = 0, y = Math.sin(w) * k * a; for (let i = 1; i < len; i++) { o[i] += y; const z = c * y - k2 * x; x = y; y = z; } }
  let l1 = 0; const kn = sr * 0.05 | 0; for (let i = 0; i < kn; i++) { l1 += (r() * 2 - 1 - l1) * 0.07; o[i] += (l1 * 2.2 + Math.sin(i / sr * 6.283 * 188) * 0.4) * V.knock * Math.exp(-i / sr * 95); } // 엄지와 나무통
  const at = sr * 0.0015 | 0, rl = sr * 0.15 | 0; let pk = 0; for (let i = 0; i < at; i++) o[i] *= i / at; for (let i = 0; i < rl; i++) o[len - 1 - i] *= i / rl; for (const s of o) pk = Math.max(pk, Math.abs(s)); for (let i = 0; i < len; i++) o[i] /= pk; return o;
}
const bank = new Map(); let bus = null, wah = null, voice = 0;
function rig(c, out, wet) { const inp = c.createGain(), lp = c.createBiquadFilter(), body = c.createBiquadFilter(), g = c.createGain(), w = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 12000; lp.Q.value = 0.5; body.type = 'peaking'; body.frequency.value = 230; body.Q.value = 1.2; body.gain.value = 3; w.gain.value = 0.35; inp.connect(lp).connect(body).connect(g); g.connect(out); g.connect(w).connect(wet); return { inp, lp, g, w }; }
function sound(c, dst, n, t, vel, v = voice) { const k = v * 32 + n; let b = bank.get(k); if (!b) { const d = render(v, n, c.sampleRate); b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); bank.set(k, b); } const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 1800 + vel * 12000; f.Q.value = 0.3; g.gain.value = 0.62 * (0.3 + 0.7 * vel) * lerp(1, 0.72, n / 16); p.pan.value = (slotOf(n) - 8) / 8 * 0.45; s.connect(f).connect(g).connect(p).connect(dst); s.start(t); return g; }
function ready() { const first = !audio.ctx, c = audio.ensure(); if (first && c) { bus = rig(c, audio.master, audio.wet); let i = 0; const pre = () => { if (i < N) { const k = voice * 32 + i; if (!bank.has(k)) { const d = render(voice, i, c.sampleRate), b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); bank.set(k, b); } i++; setTimeout(pre, 6); } }; setTimeout(pre, 40); } return c; }
function setWah(on) { if (wah === on) return; wah = on; if (bus) { const t = audio.ctx.currentTime; bus.lp.frequency.setTargetAtTime(on ? 420 : 12000, t, 0.028); bus.g.gain.setTargetAtTime(on ? 0.62 : 1, t, 0.028); } }

/* ---------- 연주 ---------- */
const amp = new Float32Array(N), press = new Float32Array(N), age = new Float32Array(N).fill(9), last = Array(N); const pops = []; const played = [];
/** 막대 하나를 튕긴다. at을 주면 그 시각에 예약한다. */
function pluck(n, vel = 0.8, at = 0, who = 'hand') {
  const c = ready(); if (c) { const t = Math.max(at, c.currentTime + 0.001); if (last[n]) last[n].gain.setTargetAtTime(0, t, 0.02); last[n] = sound(c, bus.inp, n, t, vel); played.push({ n, t }); if (played.length > 300) played.shift(); }
  const show = () => { amp[n] = 0.35 + vel * 0.65; age[n] = 0; pops.push({ n, a: 1 }); if (pops.length > 30) pops.shift(); };
  const wait = c && at ? (at - c.currentTime) * 1000 : 0; wait > 12 ? setTimeout(show, wait) : show();
  if (who === 'hand') { haptic(5); onHand(n); }
}

/* ---------- 종이 악보의 상태 ---------- */
let mode = 'free', cur = SONGS[0], head = -2, run = false, rec = null, miss = 0, idx = 0, sched = 0, speed = 0, crank = 0, tape = null, target = 0, done = false;
const SAVE = 'wl_kalimba'; let mem = {}; try { mem = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* 없음 */ }
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(mem)); } catch { /* 저장 불가 */ } };
const mel = () => cur.ev.filter((e) => !e.k);
let groups = []; // 따라 치기: 같은 때 울리는 가락 음 묶음
function prep() { const m = new Map(); for (const e of mel()) { if (!m.has(e.t)) m.set(e.t, []); m.get(e.t).push(e.n); } groups = [...m].map(([t, ns]) => ({ t, left: new Set(ns), all: ns })); idx = 0; miss = 0; done = false; head = -1.5; target = groups.length ? groups[0].t : 0; sched = cur.ev.findIndex((e) => e.t >= 0); run = false; speed = 0; }
function onHand(n) {
  if (rec) { rec.ev.push({ t: (audio.now - rec.t0) * rec.bpm / 60, n, k: 0 }); }
  if (mode !== 'follow' || done || !groups[idx]) return;
  const G = groups[idx];
  if (G.left.has(n)) { G.left.delete(n); if (!G.left.size) { idx++; if (idx >= groups.length) { done = true; target = cur.len + 1; finish(); } else target = groups[idx].t; } say(); }
  else if (!G.all.includes(n)) { miss++; wrong = 1; say(); }
}
let wrong = 0;
function finish() { const k = cur.name, b = mem[k]; const best = b === undefined || miss < b; if (cur.name && !cur.mine) { if (best) mem[k] = miss; keep(); window.WonderLab?.record({ songs: Object.keys(mem).filter((x) => SONGS.some((s) => s.name === x)).length, total: SONGS.length }, (p, q) => q.songs > (p.songs || 0)); } setTimeout(() => { for (const [i, n] of [0, 4, 7, 9, 14].entries()) pluck(n, 0.35, audio.now + i * 0.09, 'auto'); }, 900); say(); acts(); }

function say() {
  const s = $('#say');
  if (rec) s.textContent = '치는 대로 종이에 구멍이 납니다.';
  else if (mode === 'free') s.textContent = tape && cur === tape ? '새긴 종이를 오르골로 들어 보세요.' : '막대를 누르거나 죽 훑어 보세요. 울림구멍을 막으면 소리가 와우 하고 변합니다.';
  else if (mode === 'follow') s.textContent = done ? (miss ? `${cur.name}, 끝까지 쳤습니다. 다른 음은 ${miss}번.` : `${cur.name}, 틀린 음 없이 끝까지 쳤습니다.`) : `${cur.name} ${idx} / ${groups.length}${miss ? ` · 다른 음 ${miss}번` : ''}`;
  else s.textContent = `${cur.name}. 손잡이를 잡고 직접 돌릴 수 있습니다.`;
}
const btn = (t, f, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn ' + cls; b.textContent = t; b.onclick = f; return b; };
function acts() {
  const a = $('#acts');
  if (mode === 'free') a.replaceChildren(btn(rec ? '그만 새기기' : '종이에 새기기', recToggle, rec ? 'k-btn--go' : ''), ...(tape && !rec ? [btn('새긴 것 듣기', () => { cur = tape; setMode('box'); }), btn('링크 보내기', shareTape)] : []));
  else if (mode === 'follow') a.replaceChildren(btn(done ? '다시 치기' : '처음부터', () => { prep(); say(); acts(); }), btn('다른 악보', openSheet));
  else a.replaceChildren(btn(run ? '태엽 멈추기' : '태엽 감아 돌리기', () => { ready(); if (head >= cur.len) { prep(); } run = !run; if (run) startRun(); acts(); }, run ? '' : 'k-btn--go'), btn('처음부터', () => { const r = run; prep(); run = r; if (r) startRun(); acts(); }), ...(cur.mine ? [btn('링크 보내기', shareTape)] : []));
}
function setMode(m) { if (rec) recToggle(); mode = m; if (m === 'follow' && cur.mine && !cur.ev.length) cur = SONGS[0]; prep(); for (const b of $('#modes').children) b.setAttribute('aria-checked', String(b.dataset.m === m)); say(); acts(); }
/* 자동 연주: 오디오 시계로 앞서 예약 */
let run0 = 0, h0 = 0;
function startRun() { run0 = audio.now + 0.06; h0 = head; sched = cur.ev.findIndex((e) => e.t >= head - 1e-6); if (sched < 0) sched = cur.ev.length; }
function recToggle() {
  if (!rec) { ready(); rec = { ev: [], t0: audio.now + 0.05, bpm: 90, name: '내가 새긴 종이', by: '방금 친 연주', mine: true, len: 0 }; cur = rec; head = 0; }
  else { const r = rec; rec = null; if (r.ev.length > 1) { const z = r.ev[0].t; r.ev.forEach((e) => (e.t -= z)); r.len = r.ev.at(-1).t + 1; tape = r; cur = r; mem._tape = pack(r); keep(); } else { cur = SONGS[0]; } prep(); }
  say(); acts();
}
const pack = (s) => { let p = 0; return s.ev.slice(0, 300).map((e) => { const q = Math.round(e.t * 24), d = q - p; p = q; return d.toString(36) + '.' + e.n.toString(36); }).join('_'); };
function unpack(str) { try { let p = 0; const ev = str.split('_').slice(0, 300).map((x) => { const [d, n] = x.split('.'); p += parseInt(d, 36); const k = parseInt(n, 36); if (!(p >= 0) || !(k >= 0 && k < N)) throw 0; return { t: p / 24, n: k, k: 0 }; }); return ev.length ? { name: '내가 새긴 종이', by: '종이에 새긴 연주', bpm: 90, ev, len: ev.at(-1).t + 1, mine: true } : null; } catch { return null; } }
function shareTape() { const s = cur.mine ? cur : tape; if (!s) return; const url = `${location.origin}${location.pathname}#t=${pack(s)}`; window.WonderLab?.share({ title: '칼림바 종이 악보', text: '칼림바로 새긴 종이 악보입니다. 열어서 태엽을 감아 보세요.', url }); }

/* ---------- 그림 ---------- */
const cv = $('#stage'), g = cv.getContext('2d'); let W = 1, H = 1, L = null, bgc = null;
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; };
/** 나뭇결: 비스듬히 자른 나이테를 계산해 칠한다 */
function wood(w, h, seed, base, dark) {
  const [c, x] = mkc(w, h), im = x.createImageData(c.width, c.height), d = im.data, r = rng(seed), p = Array.from({ length: 6 }, () => r() * 7), s = 1.1 / Math.max(1, w / 640);
  for (let j = 0, k = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, k += 4) {
    const u = i * s / 100, v = j * s / 100, warp = Math.sin(u * 0.7 + p[0]) * 0.8 + Math.sin(u * 0.33 + v * 0.8 + p[1]) * 1.1 + Math.exp(-(((u - 4.6) / 1.1) ** 2) - (((v - 0.9) / 0.35) ** 2)) * 1.7;
    const q = v * 3 + warp, ring = q - Math.floor(q), a = ring ** 1.8 * 0.5 + (Math.sin(q * 17 + Math.sin(u * 3)) * 0.5 + 0.5) * 0.12 + (r() - 0.5) * 0.10 + (Math.sin(v * 190 + Math.sin(u * 3) * 5) > 0.93 ? 0.16 : 0), sheen = 1.05 + 0.10 * Math.sin(u * 1.3 + v * 0.8 + p[3]);
    for (let z = 0; z < 3; z++) d[k + z] = clamp(lerp(base[z], dark[z], clamp(a)) * sheen, 0, 255); d[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}
function layout() {
  const land = (W >= 600 && W <= 1000 && H <= 500), small = W < 760 && !land, short = H < 720, bot = small ? (short ? 172 : 180) : 76, bw = Math.min(W - (small ? 10 : 340), small ? 440 : 760, (H - bot) * (land ? 1.5 : 1.05)), pitch = bw * (small ? 0.935 : 0.88) / N, cx = W / 2;
  const by = small || land ? Math.round(H * (short ? 0.25 : 0.31)) : Math.round(H * 0.31), bh = H - bot - by - 10;
  L = { small, bw, pitch, cx, by, bh, bridge: by + bh * 0.245, slit: by + 4, top: small ? 70 : 0, hole: { x: cx, y: by + bh * 0.112, r: Math.min(bw * 0.05, bh * 0.062) } };
  L.x = (n) => cx + (slotOf(n) - 8) * pitch; L.tip = (n) => { const u = Math.abs(slotOf(n) - 8) / 8; return by + bh * lerp(0.93, 0.62, u ** 0.92); };
  L.ppb = (L.slit - L.top) / (small ? 4 : 4.4); L.crank = { x: cx + bw / 2 + (small ? -34 : 76), y: small ? L.top + 44 + 34 : by + bh * 0.16, r: small ? 40 : 62 };
  paintBack();
}
function paintBack() {
  const dpr = view.dpr, [c, x] = mkc(W * dpr, H * dpr), r = rng(12); x.scale(dpr, dpr);
  x.fillStyle = '#ddd0b8'; x.fillRect(0, 0, W, H);
  // 리넨 식탁보
  x.lineWidth = 1; for (let i = 0; i < W; i += 3) { x.strokeStyle = `rgba(${r() < 0.5 ? '255,250,236' : '120,96,64'},${0.05 + r() * 0.09})`; x.beginPath(); x.moveTo(i + r(), 0); x.lineTo(i + r() * 2, H); x.stroke(); } for (let j = 0; j < H; j += 3) { x.strokeStyle = `rgba(${r() < 0.5 ? '255,250,236' : '120,96,64'},${0.05 + r() * 0.09})`; x.beginPath(); x.moveTo(0, j + r()); x.lineTo(W, j + r() * 2); x.stroke(); }
  x.fillStyle = 'rgba(156,64,40,.55)'; for (const k of [0.06, 0.94]) { x.fillRect(W * k - 5, 0, 3, H); x.fillRect(W * k + 1, 0, 1.4, H); x.fillRect(W * k + 5, 0, 3, H); }
  // 창으로 들어온 오후 빛과 나뭇잎 그림자
  let q = x.createLinearGradient(0, 0, W, H); q.addColorStop(0, 'rgba(255,236,190,.55)'); q.addColorStop(0.5, 'rgba(255,240,210,.05)'); q.addColorStop(1, 'rgba(80,50,26,.34)'); x.fillStyle = q; x.fillRect(0, 0, W, H);
  x.save(); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(96,70,40,.16)'; for (let i = 0; i < 34; i++) { x.save(); x.translate(W * (0.55 + r() * 0.5), H * r() * 0.62); x.rotate(r() * 6.3); x.beginPath(); x.ellipse(0, 0, 12 + r() * 46, 6 + r() * 13, 0, 0, 7); x.fill(); x.restore(); } x.restore();
  // 나무 몸통
  const { bw, by, bh, cx } = L, a = cx - bw / 2, tex = wood(bw, bh, 5, [178, 104, 58], [74, 32, 15]);
  const shape = (o = 0) => { x.beginPath(); x.moveTo(a + 20 + o, by + o); x.lineTo(a + bw - 20 - o, by + o); x.quadraticCurveTo(a + bw - o, by + o, a + bw - o, by + 24); x.lineTo(a + bw - bw * 0.02 - o, by + bh * 0.8); x.quadraticCurveTo(a + bw - bw * 0.04 - o, by + bh - o, a + bw * 0.86, by + bh - o); x.lineTo(a + bw * 0.14, by + bh - o); x.quadraticCurveTo(a + bw * 0.04 + o, by + bh - o, a + bw * 0.02 + o, by + bh * 0.8); x.lineTo(a + o, by + 24); x.quadraticCurveTo(a + o, by + o, a + 20 + o, by + o); x.closePath(); };
  x.save(); x.shadowColor = 'rgba(46,24,8,.6)'; x.shadowBlur = 34 * dpr; x.shadowOffsetX = 8 * dpr; x.shadowOffsetY = 18 * dpr; x.fillStyle = '#4a2411'; shape(); x.fill(); x.restore();
  x.save(); shape(); x.clip(); x.drawImage(tex, a, by, bw, bh); q = x.createLinearGradient(a, by, a + bw * 0.6, by + bh); q.addColorStop(0, 'rgba(255,222,170,.34)'); q.addColorStop(0.35, 'rgba(255,210,150,.06)'); q.addColorStop(1, 'rgba(30,10,2,.42)'); x.fillStyle = q; x.fillRect(a, by, bw, bh);
  x.lineWidth = 7; x.strokeStyle = 'rgba(255,214,160,.32)'; shape(2); x.stroke(); x.lineWidth = 3; x.strokeStyle = 'rgba(40,14,4,.55)'; shape(0); x.stroke(); x.restore();
  // 울림구멍
  const h = L.hole; x.fillStyle = '#1a0a04'; x.beginPath(); x.arc(h.x, h.y, h.r, 0, 7); x.fill(); q = x.createLinearGradient(h.x, h.y - h.r, h.x, h.y + h.r); q.addColorStop(0, '#2a1006'); q.addColorStop(1, '#d79c62'); x.strokeStyle = q; x.lineWidth = 2.5; x.stroke(); x.strokeStyle = 'rgba(52,20,6,.6)'; x.lineWidth = 1.2; for (const k of [1.35, 1.5]) { x.beginPath(); x.arc(h.x, h.y, h.r * k, 0, 7); x.stroke(); }
  // 막대를 받치는 나무 쐐기(뒤)
  const bx = cx - L.pitch * 8.75, bwid = L.pitch * 17.5; x.fillStyle = 'rgba(20,8,2,.35)'; x.fillRect(bx, L.bridge + 26, bwid, 9); q = x.createLinearGradient(0, L.bridge + 14, 0, L.bridge + 27); q.addColorStop(0, '#e0b27a'); q.addColorStop(1, '#7a4722'); x.fillStyle = q; x.fillRect(bx, L.bridge + 14, bwid, 13);
  bgc = c;
}
function tine(n) {
  const x = L.x(n), w = L.pitch * 0.74, y0 = L.bridge - 24, y1 = L.tip(n), a = amp[n], p = press[n], lift = 1 + a * 0.8 - p * 0.7, sw = reduced() ? 0 : Math.sin(age[n] * (46 - n)) * a;
  // 그림자: 막대가 떨리면 나무에서 멀어졌다 가까워진다
  g.fillStyle = `rgba(28,10,2,${0.42 - p * 0.1})`; g.beginPath(); g.moveTo(x - w / 2 + 2, L.bridge + 24); g.lineTo(x + w / 2 + 2, L.bridge + 24); g.lineTo(x + w / 2 + 5 * lift + sw * 3, y1 + 5 * lift); g.lineTo(x - w / 2 + 5 * lift + sw * 3, y1 + 5 * lift); g.fill();
  const q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0), hi = 0.32 + sw * 0.22; q.addColorStop(0, '#6f7274'); q.addColorStop(clamp(hi - 0.16, 0.02, 0.9), '#b9bcba'); q.addColorStop(clamp(hi, 0.05, 0.92), '#fdfcf4'); q.addColorStop(clamp(hi + 0.2, 0.1, 0.95), '#aeb1b0'); q.addColorStop(1, '#55585a');
  const yy = y1 + a * Math.abs(sw) * 1.5 - p * 3; const path = () => { g.beginPath(); g.moveTo(x - w / 2, y0); g.lineTo(x + w / 2, y0); g.lineTo(x + w / 2, yy - w * 0.4); g.quadraticCurveTo(x + w / 2, yy, x, yy); g.quadraticCurveTo(x - w / 2, yy, x - w / 2, yy - w * 0.4); g.closePath(); };
  if (a > 0.08 && !reduced()) { g.globalAlpha = a * 0.3; for (const o of [-1.6, 1.6]) { g.save(); g.translate(o * a, 0); g.fillStyle = '#eef0ea'; path(); g.fill(); g.restore(); } g.globalAlpha = 1; }
  g.fillStyle = q; path(); g.fill();
  const v = g.createLinearGradient(0, y0, 0, yy); v.addColorStop(0, 'rgba(30,24,16,.45)'); v.addColorStop(0.16, 'rgba(255,255,255,.12)'); v.addColorStop(0.3, 'rgba(40,34,26,.08)'); v.addColorStop(0.93, 'rgba(255,255,255,.0)'); v.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = v; path(); g.fill();
  if (mode === 'follow' && !done && groups[idx]?.left.has(n)) { g.fillStyle = `rgba(255,150,40,${0.42 + 0.18 * Math.sin(T * 6)})`; path(); g.fill(); }
  if (p > 0.05) { g.fillStyle = `rgba(30,14,4,${p * 0.22})`; path(); g.fill(); }
  g.textAlign = 'center'; g.fillStyle = '#2b2620'; const fs = L.pitch < 27 ? 13 : 16; g.font = `${fs}px "Gowun Dodum", sans-serif`; g.fillText(nm(n), x, y1 - w * 0.5 - 2); const oc = Math.floor(n / 7); for (let i = 0; i < oc; i++) { g.beginPath(); g.arc(x + (i - (oc - 1) / 2) * 5, y1 - w * 0.5 - fs - 4, 1.6, 0, 7); g.fill(); }
  if (!L.small) { g.fillStyle = 'rgba(255,232,196,.85)'; g.font = '12px "Gowun Dodum", sans-serif'; g.fillText(KEYS[n].toUpperCase(), x, y1 + 20); }
}
function strip() { // 종이 악보
  const { cx, pitch, slit, top, ppb } = L, w = pitch * 17 + pitch * 0.5, x0 = cx - w / 2, off = rec ? -head : head; if (mode === 'free' && !rec) return;
  g.save(); g.beginPath(); g.rect(0, top, W, slit - top); g.clip();
  g.fillStyle = 'rgba(70,44,18,.28)'; g.fillRect(x0 + 6, 0, w + 3, slit); const q = g.createLinearGradient(x0, 0, x0 + w, 0); q.addColorStop(0, '#e6d3a6'); q.addColorStop(0.08, '#f4e6c4'); q.addColorStop(0.9, '#f1e1bb'); q.addColorStop(1, '#d8c391'); g.fillStyle = q; g.fillRect(x0, 0, w, slit);
  g.strokeStyle = 'rgba(80,106,120,.28)'; g.lineWidth = 1; g.beginPath(); for (let s = 0; s < 17; s++) { const x = cx + (s - 8) * pitch; g.moveTo(x, 0); g.lineTo(x, slit); } g.stroke();
  const yOf = (t) => (rec ? slit - (head - t) * ppb : slit - (t - head) * ppb), b0 = rec ? Math.floor(head - (slit - top) / ppb) - 1 : Math.floor(head) - 1, b1 = b0 + Math.ceil((slit - top) / ppb) + 3;
  g.strokeStyle = 'rgba(80,106,120,.38)'; g.beginPath(); for (let b = b0; b <= b1; b++) { const y = yOf(b); g.moveTo(x0, y); g.lineTo(x0 + w, y); } g.stroke();
  const next = mode === 'follow' && groups[idx] && !done ? groups[idx].t : null, r = Math.min(pitch * 0.36, 11);
  for (const e of cur.ev) {
    const y = yOf(e.t); if (y < top - 20 || y > slit + 14) continue; const x = L.x(e.n), hot = next === e.t && !e.k;
    g.fillStyle = e.k ? 'rgba(74,44,22,.62)' : hot ? '#a63d22' : '#3d2413'; const rr = e.k ? r * 0.62 : hot ? r * (1.12 + (reduced() ? 0 : Math.sin(T * 6) * 0.1)) : r; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,250,232,.9)'; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y + 0.8, rr, 0.35, 2.8); g.stroke();
  }
  if (!rec && cur.len) { const y = yOf(cur.len + 0.9); if (y > top) { g.fillStyle = 'rgba(217,205,184,.94)'; } g.fillStyle = '#8a6d47'; g.font = '700 20px "Gaegu", sans-serif'; g.textAlign = 'center'; const yt = yOf(-1.05); if (yt > top - 20) g.fillText(cur.name, cx, yt); }
  g.restore();
  // 종이가 들어가는 황동 롤러
  const rq = g.createLinearGradient(0, slit - 9, 0, slit + 9); rq.addColorStop(0, '#5d431a'); rq.addColorStop(0.3, '#f3d98d'); rq.addColorStop(0.55, '#b58b3c'); rq.addColorStop(1, '#4c3512'); g.fillStyle = 'rgba(40,20,4,.3)'; g.fillRect(x0 - 10, slit + 4, w + 24, 10); g.fillStyle = rq; g.beginPath(); g.roundRect(x0 - 12, slit - 9, w + 24, 18, 6); g.fill(); g.strokeStyle = 'rgba(60,38,8,.4)'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 40; k++) { const u = ((k / 40 + crank * 0.12) % 1 + 1) % 1, y = slit - Math.cos(u * Math.PI) * 9; if (k % 4 === 0) { g.moveTo(x0 - 12, y); g.lineTo(x0 + w + 12, y); } } g.stroke();
}
function drawCrank() {
  if (mode !== 'box') return; const c = L.crank, a = crank * Math.PI * 2; g.save(); g.translate(c.x, c.y);
  if (!L.small) { g.fillStyle = '#7d5c24'; g.fillRect(-76 + 6, -6, 70, 12); }
  g.fillStyle = 'rgba(40,20,4,.28)'; g.beginPath(); g.arc(5, 8, c.r * 0.56, 0, 7); g.fill(); const q = g.createRadialGradient(-8, -10, 2, 0, 0, c.r * 0.6); q.addColorStop(0, '#fbe6a6'); q.addColorStop(1, '#8a6424'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, c.r * 0.52, 0, 7); g.fill(); g.strokeStyle = '#5d431a'; g.lineWidth = 2; g.stroke();
  g.rotate(a); g.fillStyle = '#c79c4a'; g.strokeStyle = '#6a4c1c'; g.beginPath(); g.roundRect(-7, -c.r, 14, c.r + 7, 7); g.fill(); g.stroke(); g.beginPath(); const k = g.createRadialGradient(-4, -c.r - 5, 1, 0, -c.r, 15); k.addColorStop(0, '#c4552f'); k.addColorStop(1, '#5d1f0e'); g.fillStyle = k; g.arc(0, -c.r, L.small ? 15 : 18, 0, 7); g.fill(); g.restore();
}
let T = 0;
function frame(_, dt) {
  T += dt; if (!L) return; g.drawImage(bgc, 0, 0, W, H); wrong = Math.max(0, wrong - dt * 3);
  // 종이 움직임
  if (rec) { head = (audio.now - rec.t0) * rec.bpm / 60; if (head > 200) recToggle(); }
  else if (mode === 'follow') { const p = head; const goal = idx ? target : target; head = Math.min(goal, head + Math.max(0.5, (goal - head) * 7) * dt * (idx || head < goal ? 1 : 0) + (goal - head) * Math.min(1, dt * 5)); while (sched >= 0 && sched < cur.ev.length && cur.ev[sched].t <= head + 1e-4) { const e = cur.ev[sched++]; if (e.k) pluck(e.n, 0.28, 0, 'auto'); } crank += (head - p) / 4; }
  else if (mode === 'box') {
    if (run) { const t = audio.now, b = cur.bpm / 60; head = Math.max(h0, h0 + (t - run0 - (audio.ctx?.outputLatency || 0)) * b); while (sched < cur.ev.length && run0 + (cur.ev[sched].t - h0) / b < t + 0.12) { const e = cur.ev[sched++]; pluck(e.n, e.k ? 0.42 : 0.8, run0 + (e.t - h0) / b, 'auto'); } crank = head / 4; if (head > cur.len + 1.4) { run = false; acts(); } }
    else if (hold?.k === 'crank' || Math.abs(speed) > 0.02) { if (hold?.k !== 'crank') speed *= Math.exp(-dt * 3); const p = head; if (hold?.k !== 'crank') { crank += speed * dt; head += speed * dt * 4; } head = clamp(head, -1.5, cur.len + 1.5); if (head > p || hold?.k === 'crank') fireTo(); }
  }
  strip(); drawCrank();
  for (let n = 0; n < N; n++) { age[n] += dt; amp[n] *= Math.exp(-dt * (1.5 + n * 0.09)); const want = held(n) ? 1 : 0; press[n] += (want - press[n]) * Math.min(1, dt * 30); }
  if (mode === 'follow' && groups[idx] && !done) for (const n of groups[idx].left) { const x = L.x(n), y = L.tip(n), k = 0.5 + 0.25 * Math.sin(T * 6); g.fillStyle = `rgba(255,206,120,${k})`; g.beginPath(); g.roundRect(x - L.pitch * 0.62, L.bridge + 30, L.pitch * 1.24, y - L.bridge - 18, L.pitch * 0.5); g.fill(); }
  for (let n = 0; n < N; n++) tine(n);
  // 막대를 누르는 쇠봉과 나사
  const bx = L.cx - L.pitch * 8.8, bwid = L.pitch * 17.6, by = L.bridge; g.fillStyle = 'rgba(20,8,2,.4)'; g.fillRect(bx + 2, by + 6, bwid, 6); let q = g.createLinearGradient(0, by - 6, 0, by + 7); q.addColorStop(0, '#75797a'); q.addColorStop(0.3, '#ffffff'); q.addColorStop(0.6, '#9da1a1'); q.addColorStop(1, '#404445'); g.fillStyle = q; g.beginPath(); g.roundRect(bx, by - 6, bwid, 13, 6); g.fill();
  for (const u of [0.03, 0.5, 0.97]) { const x = bx + bwid * u; g.fillStyle = '#4b4f50'; g.beginPath(); g.arc(x, by, 8, 0, 7); g.fill(); g.fillStyle = '#c9cccb'; g.beginPath(); g.arc(x - 1, by - 1, 6, 0, 7); g.fill(); g.strokeStyle = '#4b4f50'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 4, by + 3); g.lineTo(x + 3, by - 4); g.stroke(); }
  if (wah) { const h = L.hole; q = g.createRadialGradient(h.x - 4, h.y - 6, 2, h.x, h.y, h.r * 1.3); q.addColorStop(0, '#f1c9a4'); q.addColorStop(0.8, '#c98f68'); q.addColorStop(1, 'rgba(160,100,66,0)'); g.fillStyle = q; g.beginPath(); g.arc(h.x, h.y, h.r * 1.3, 0, 7); g.fill(); }
  // 울림
  for (let i = pops.length - 1; i >= 0; i--) { const o = pops[i]; o.a -= dt * 1.7; if (o.a <= 0) { pops.splice(i, 1); continue; } const x = L.x(o.n), y = L.tip(o.n) + 4; g.strokeStyle = `rgba(255,226,170,${o.a * 0.75})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, (1 - o.a) * L.pitch * 2.3 + 6, (1 - o.a) * L.pitch * 1.3 + 4, 0, 0, 7); g.stroke(); }
  if (wrong > 0) { g.fillStyle = `rgba(120,30,10,${wrong * 0.12})`; g.fillRect(0, 0, W, H); }
}
function fireTo() { if (head < (cur.ev[sched - 1]?.t ?? -9)) sched = cur.ev.findIndex((e) => e.t > head); if (sched < 0) sched = cur.ev.length; while (sched < cur.ev.length && cur.ev[sched].t <= head) { const e = cur.ev[sched++]; pluck(e.n, e.k ? 0.42 : 0.75, 0, 'auto'); } }

/* ---------- 손가락: 여러 개를 따로 따라간다 ---------- */
const fingers = new Map(); let hold = null; const held = (n) => { for (const f of fingers.values()) if (f.n === n) return true; return keysDown.has(n); };
const keysDown = new Set();
const at = (p) => { if (p.y < L.bridge - 6 || p.y > L.by + L.bh + 30) return -1; const s = Math.round((p.x - L.cx) / L.pitch) + 8; if (s < 0 || s > 16 || Math.abs((p.x - L.cx) / L.pitch + 8 - s) > 0.51) return -1; const n = noteAt[s]; return p.y > L.tip(n) + 34 ? -1 : n; };
cv.addEventListener('pointerdown', (e) => {
  const p = pointIn(cv, e); ready(); closeSheet(); try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 끝남 */ }
  const c = L.crank; if (mode === 'box' && Math.hypot(p.x - c.x, p.y - c.y) < c.r + 26) { if (run) { run = false; acts(); } sched = cur.ev.findIndex((q) => q.t > head); if (sched < 0) sched = cur.ev.length; hold = { k: 'crank', id: e.pointerId, a: Math.atan2(p.y - c.y, p.x - c.x), t: performance.now() }; speed = 0; if (head >= cur.len + 1.4) prep(); return; }
  if (Math.hypot(p.x - L.hole.x, p.y - L.hole.y) < Math.max(L.hole.r * 1.5, 24)) { fingers.set(e.pointerId, { hole: true }); setWah(true); return; }
  const n = at(p); fingers.set(e.pointerId, { n, y: p.y, x: p.x, t: performance.now() }); if (n >= 0) pluck(n, clamp(0.62 + (p.y - L.bridge) / (L.tip(n) - L.bridge) * 0.35, 0.5, 0.95));
});
cv.addEventListener('pointermove', (e) => {
  const p = pointIn(cv, e);
  if (hold?.id === e.pointerId) { const c = L.crank, a = Math.atan2(p.y - c.y, p.x - c.x); let d = a - hold.a; d = Math.atan2(Math.sin(d), Math.cos(d)); hold.a = a; const now = performance.now(), dt = Math.max(0.004, (now - hold.t) / 1000); hold.t = now; crank += d / 6.2832; head = clamp(head + Math.max(0, d) / 6.2832 * 4, -1.5, cur.len + 1.5); speed = lerp(speed, clamp(Math.max(0, d) / 6.2832 / dt, 0, 3), 0.3); fireTo(); return; }
  const f = fingers.get(e.pointerId); if (!f || f.hole) { if (!f && e.pointerType === 'mouse') cv.style.cursor = at(p) >= 0 ? 'pointer' : (mode === 'box' && Math.hypot(p.x - L.crank.x, p.y - L.crank.y) < L.crank.r + 26) ? 'grab' : 'default'; return; }
  const n = at(p); if (n !== f.n) { const v = Math.abs(p.x - f.x) / Math.max(1, performance.now() - f.t); f.n = n; f.x = p.x; f.t = performance.now(); if (n >= 0) pluck(n, clamp(0.4 + v * 0.35, 0.4, 0.9)); }
});
const up = (e) => { const f = fingers.get(e.pointerId); if (hold?.id === e.pointerId) hold = null; fingers.delete(e.pointerId); if (f?.hole) setWah(false); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); ready(); setWah(true); return; } if (e.key === 'Escape') return closeSheet(); const n = KEYS.indexOf(e.key.toLowerCase()); if (n >= 0) { keysDown.add(n); pluck(n, 0.8); } });
addEventListener('keyup', (e) => { if (e.key === ' ') setWah(false); keysDown.delete(KEYS.indexOf(e.key.toLowerCase())); });
addEventListener('blur', () => { keysDown.clear(); fingers.clear(); setWah(false); });

/* ---------- 악보 종이 고르기 ---------- */
function paintSheet() {
  const list = tape ? [tape, ...SONGS] : SONGS;
  $('#songs').replaceChildren(...list.map((s) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'song' + (s === cur ? ' is-on' : ''); b.innerHTML = '<b></b><span></span><em></em>'; b.children[0].textContent = s.name; b.children[1].textContent = s.by; const m = mem[s.name]; b.children[2].textContent = s.mine || m === undefined ? '' : m ? `다른 음 ${m}번` : '틀린 음 없음'; b.onclick = () => { cur = s; setMode(mode === 'free' ? 'follow' : mode); closeSheet(); }; return b; }));
  $('#voices').replaceChildren(...VOICES.map((v, i) => { const b = btn(v.name, () => { ready(); voice = i; pluck(7, 0.7, 0, 'auto'); paintSheet(); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === voice)); if (i === voice) b.classList.add('is-on'); return b; }));
}
function openSheet() { paintSheet(); $('#sheet').hidden = false; $('#b-song').setAttribute('aria-expanded', 'true'); }
function closeSheet() { $('#sheet').hidden = true; $('#b-song').setAttribute('aria-expanded', 'false'); }
$('#b-song').onclick = () => ($('#sheet').hidden ? openSheet() : closeSheet()); $('#b-shut').onclick = closeSheet;
for (const b of $('#modes').children) b.onclick = () => { ready(); setMode(b.dataset.m); };
audio.bindMute($('#b-mute'));

const view = fitCanvas(cv, { ctx: g, onResize: (w, h) => { W = w; H = h; queueMicrotask(layout); } }); W = view.w; H = view.h; layout();
{ const m = location.hash.match(/t=([^&]+)/), s = m && unpack(decodeURIComponent(m[1])); if (mem._tape) tape = unpack(mem._tape); if (s) { s.name = '받은 종이'; tape = s; cur = s; setMode('box'); } else setMode('follow'); }
loop({ render: frame }).start();

async function bounce(s, v = voice) { const sr = 44100, b = s.bpm / 60, o = new OfflineAudioContext(2, sr * Math.min(20, s.len / b + 2), sr), m = o.createGain(), cp = o.createDynamicsCompressor(), wet = o.createGain(), cv2 = o.createConvolver(), ir = o.createBuffer(2, sr * 2.2, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; } cv2.buffer = ir; wet.gain.value = 0.35; m.gain.value = 0.8; cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = 0.004; cp.release.value = 0.18; wet.connect(cv2).connect(m); m.connect(cp).connect(o.destination); const R = rig(o, m, wet), keepB = new Map(bank); bank.clear(); for (const e of s.ev) if (e.t / b < 19) sound(o, R.inp, e.n, e.t / b + 0.01, e.k ? 0.42 : 0.8, v); const x = (await o.startRendering()).getChannelData(0); bank.clear(); for (const [k, q] of keepB) bank.set(k, q); let p = 0, e = 0; for (const q of x) { p = Math.max(p, Math.abs(q)); e += q * q; } return { peak: p, rms: Math.sqrt(e / x.length) }; }
window.__lab = { SONGS, MIDI, VOICES, render, bounce, played, setMode, get L() { return L; }, get mode() { return mode; }, get idx() { return idx; }, get need() { return groups[idx] ? [...groups[idx].left] : []; }, get done() { return done; }, get miss() { return miss; }, get head() { return head; }, get tape() { return tape; }, get wah() { return wah; }, pick(i) { cur = SONGS[i]; setMode(mode); }, get cur() { return cur; }, pack, unpack };
