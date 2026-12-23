import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, shader, rng, haptic as buzz, pointIn } from '../lib/kit.js';
const haptic = (ms) => { if (navigator.userActivation?.hasBeenActive) buzz(ms); }; // 저절로 자라는 동안에는 떨지 않는다
const lab = window.WonderLab, nf = (n) => n.toLocaleString('ko-KR');

/* ═════ 배양접시 ═════ 512×512 칸 위의 원. 접시 벽 밖은 언제나 빈칸 */
const N = 512, RAD = 250, SZ = N * N;
let cur = new Uint8Array(SZ), nxt = new Uint8Array(SZ), age = new Uint8Array(SZ), tex = new Uint8Array(SZ * 4), dish = new Uint8Array(SZ);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) dish[y * N + x] = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) < RAD ? 1 : 0;
let gen = 0, pop = 0, born = 0, spot = -1, texDirty = true, box = [N, N, 0, 0]; // x0 y0 x1 y1
const RULES = [
  { n: '콘웨이', s: 'B3/S23', d: '이웃이 셋이면 태어나고, 둘이나 셋이면 살아남아요. 나머지는 외롭거나 붐벼서 사라져요.' }, { n: '하이라이프', s: 'B36/S23', d: '이웃이 여섯이어도 태어나요. 자기를 복사하는 무늬가 나와요.' },
  { n: '낮과 밤', s: 'B3678/S34678', d: '산 칸과 빈칸을 맞바꾸어도 똑같이 돌아가는 규칙이에요. 덩어리가 천천히 뭉쳐요.' }, { n: '씨앗', s: 'B2/S', d: '이웃이 둘이면 태어나고, 산 세포는 바로 사라져요. 작은 점도 폭발하듯 번져요.' }];
let rule = 0, table = new Uint8Array(18);
function setRule(i) { rule = i; const [b, s] = RULES[i].s.split('/').map((t) => t.slice(1)); table.fill(0); for (const c of b) table[+c] = 1; for (const c of s) table[9 + +c] = 1; $$('#rules button').forEach((el, k) => el.setAttribute('aria-pressed', String(k === i))); $('#rule-d').textContent = RULES[i].d; wake(); }
function step() {
  let [x0, y0, x1, y1] = box; x0 = Math.max(1, x0 - 1); y0 = Math.max(1, y0 - 1); x1 = Math.min(N - 2, x1 + 1); y1 = Math.min(N - 2, y1 + 1);
  let a = N, b = N, c = 0, d = 0, p = 0; const g = cur, h = nxt; born = 0; spot = -1;
  for (let y = y0; y <= y1; y++) {
    let i = y * N + x0, l = g[i - N - 1] + g[i - 1] + g[i + N - 1], m = g[i - N] + g[i] + g[i + N];
    for (let x = x0; x <= x1; x++, i++) {
      const r = g[i - N + 1] + g[i + 1] + g[i + N + 1], was = g[i], n = l + m + r - was, live = table[was * 9 + n] & dish[i]; l = m; m = r; h[i] = live; const t = i * 4; tex[t + 3] = was * 255;
      if (live) { p++; if (!was && Math.random() * ++born < 1) spot = i; const e = was ? Math.min(255, age[i] + 3) : 1; age[i] = e; tex[t] = 255; tex[t + 1] = e; if (tex[t + 2]) tex[t + 2] = 0; }
      else { tex[t] = 0; if (was) { tex[t + 2] = 255; age[i] = 0; } else if (tex[t + 2]) tex[t + 2] = (tex[t + 2] * 0.93) | 0; }
      if (live || tex[t + 2]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    }
  }
  box = [Math.min(a, x0 + 1), Math.min(b, y0 + 1), Math.max(c, x1 - 1), Math.max(d, y1 - 1)]; if (!p && a > c) box = [N, N, 0, 0];
  if (a <= c && gen % 8 === 0) box = [a, b, c, d]; // 자국까지 사라진 가장자리만 줄인다. 두 판 모두 비어 있어 안전하다
  [cur, nxt] = [nxt, cur]; gen++; pop = p; texDirty = true; phase = 0;
}
function put(x, y, v) { if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return; const i = y * N + x; if (!dish[i] || cur[i] === v) return; cur[i] = v; age[i] = v; pop += v ? 1 : -1; tex.set([v * 255, v, v ? 0 : 200, 0], i * 4); texDirty = true; if (x < box[0]) box[0] = x; if (x > box[2]) box[2] = x; if (y < box[1]) box[1] = y; if (y > box[3]) box[3] = y; }
function wipeAll() { cur.fill(0); nxt.fill(0); age.fill(0); tex.fill(0); pop = 0; gen = 0; box = [N, N, 0, 0]; texDirty = true; hist = []; at = -1; record(); wake(); }

/* 되감기: 세대마다 접시를 비트로 접어 둔다 */
const KEEP = 600; let hist = [], at = -1;
function pack() { const b = new Uint8Array(SZ >> 3); for (let i = 0; i < SZ; i++) if (cur[i]) b[i >> 3] |= 1 << (i & 7); return b; }
function record(replace) { if (at < hist.length - 1) hist.length = at + 1; const h = { b: pack(), gen, pop }; if (replace && hist.length) hist[hist.length - 1] = h; else hist.push(h); if (hist.length > KEEP) hist.shift(); at = hist.length - 1; }
function restore(h, a) { cur.fill(0); nxt.fill(0); tex.fill(0); age.fill(0); pop = 0; box = [N, N, 0, 0]; for (let i = 0; i < SZ; i++) if (h.b[i >> 3] >> (i & 7) & 1) { put(i % N, (i / N) | 0, 1); age[i] = a; tex[i * 4 + 1] = a; tex[i * 4 + 3] = 255; } gen = h.gen; }
function seek(i) { i = clamp(Math.round(i), 0, hist.length - 1); if (i === at) return; const from = Math.max(0, i - 8); restore(hist[from], 30); let ok = true; for (let k = from; k < i; k++) { step(); if (pop !== hist[k + 1].pop) { ok = false; break; } } if (!ok) restore(hist[i], 12); at = i; gen = hist[i].gen; phase = 1; wake(); paint(); }
const advance = () => { step(); record(); };

/* ═════ 표본 ═════ */
function rle(s) { const out = []; let x = 0, y = 0, n = ''; for (const c of s) { if (/\d/.test(c)) { n += c; continue; } const k = +n || 1; n = ''; if (c === 'b') x += k; else if (c === 'o') for (let i = 0; i < k; i++) out.push([x++, y]); else if (c === '$') { y += k; x = 0; } } return out; }
const PAT = [
  { n: '물방울', d: '무작위로 섞인 세포 한 방울이에요. 무엇이 남을지는 떨어뜨려 봐야 알아요.', soup: true },
  { n: '글라이더', r: 'bo$2bo$3o!', go: Math.PI / 4, d: '네 세대마다 대각선으로 한 칸씩 걸어가요. 문지르면 그쪽으로 날아가요.' },
  { n: '글라이더 총', r: '24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!', d: '30세대마다 글라이더를 하나씩 쏴요. 1970년 빌 고스퍼 팀이 찾았어요.' },
  { n: '펄서', r: '2b3o3b3o2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2$2b3o3b3o$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!', d: '세 세대마다 같은 모습으로 돌아와요.' },
  { n: '긴 진동자', r: '2bo4bo$2ob4ob2o$2bo4bo!', d: '펜타데카슬론. 15세대가 한 박자예요.' },
  { n: '우주선', r: 'bo2bo$o$o3bo$4o!', go: Math.PI, d: '두 세대에 한 칸씩 옆으로 날아가요. 문지르면 그쪽으로 날아가요.' },
  { n: 'R-펜토미노', r: 'b2o$2o$bo!', d: '세포 다섯 개로 시작해요. 끝없이 넓은 판에서는 1,103세대 동안 요동쳐요.' },
  { n: '도토리', r: 'bo$3bo$2o2b3o!', d: '세포 일곱 개. 끝없이 넓은 판에서는 5,206세대가 지나야 잠잠해져요.' },
  { n: '다이하드', r: '6bo$2o$bo3b3o!', d: '버티고 버티다 130세대에 흔적 없이 사라져요.' },
  { n: '끝없는 줄', r: '6bo$4bob2o$4bobo$4bo$2bo$obo!', d: '세포 열 개가 블록을 줄줄이 남기며 접시 벽까지 나아가요.' },
  { n: '복제자', r: '2b3o$bo2bo$o3bo$o2bo$3o!', rule: 1, d: '하이라이프 규칙에서 자기 복사본을 대각선으로 늘려요. 떨어뜨리면 규칙이 바뀌어요.' }];
for (const p of PAT) if (p.r) { p.c = rle(p.r); p.w = Math.max(...p.c.map((c) => c[0])) + 1; p.h = Math.max(...p.c.map((c) => c[1])) + 1; }
let sel = 0, turn = 0, aimed = -1; const turnNow = () => (aimed >= 0 ? aimed : turn);
const turned = (turn = turnNow()) => { const p = PAT[sel]; if (!p.c) return []; return p.c.map(([x, y]) => { let a = x - (p.w - 1) / 2, b = y - (p.h - 1) / 2; for (let i = 0; i < turn; i++) [a, b] = [-b, a]; return [Math.round(a - 0.01), Math.round(b - 0.01)]; }); };
function drop(cx, cy, quiet) {
  const p = PAT[sel]; wake(); cx = Math.floor(cx); cy = Math.floor(cy);
  if (p.soup) { for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (Math.hypot(x, y) < 6.5 && Math.random() < 0.42) put(cx + x, cy + y, 1); } else for (const [x, y] of turned()) put(cx + x, cy + y, 1);
  if (p.rule != null && rule !== p.rule) { setRule(p.rule); lab?.toast(`${RULES[p.rule].n} 규칙으로 바꾸었어요.`, 1800); }
  record(true); if (quiet) return; ripples.push({ x: cx + 0.5, y: cy + 0.5, t: 0 }); splash(cx, cy, p.soup ? 14 : 9); pluck(cy, cx, 1.5); audio.tone({ freq: 300, slideTo: 130, dur: 0.18, gain: 0.16 }); haptic(8);
}

/** 손끝이 지나간 길에 세포를 뿌린다. 길 둘레 세 칸 안에 듬성듬성 */
function sprinkle(a, b) { wake(); const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let k = 0; k <= n; k++) for (let q = 0; q < 5; q++) { const w = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 3.4; put(Math.floor(lerp(a[0], b[0], k / n) + Math.cos(w) * d), Math.floor(lerp(a[1], b[1], k / n) + Math.sin(w) * d), 1); } record(true); }
/* 소리: 화면 위쪽일수록 높은 다섯 음. 태어난 자리가 그대로 가락이 된다 */
const SCALE = [0, 2, 4, 7, 9]; const noteAt = (y) => { const k = clamp(Math.round((1 - clamp((y - cam.y) * cam.z / view.h + 0.5)) * 14), 0, 14); return 196 * 2 ** ((SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12); }, panAt = (x) => clamp((x - cam.x) * cam.z / view.w * 1.5, -0.8, 0.8);
const inView = (x, y) => Math.abs(x - cam.x) * cam.z < view.w / 2 && Math.abs(y - cam.y) * cam.z < view.h / 2;
function pluck(y, x, g = 1) { const f = noteAt(y), pan = panAt(x); audio.tone({ freq: f, dur: 0.42, gain: 0.06 * g, type: 'triangle', cutoff: 2600, send: 0.35, pan }); audio.tone({ freq: f * 3, dur: 0.07, gain: 0.014 * g, pan }); audio.noise({ dur: 0.02, gain: 0.05 * g, freq: 2400 + Math.random() * 1500, q: 2, pan }); }
let beatT = 0; function hum() { const now = performance.now(); if (!audio.ctx || spot < 0 || now - beatT < 145) return; beatT = now; const x = spot % N, y = (spot / N) | 0; if (!inView(x, y) || Math.random() > 0.2 + born / 40) return; audio.tone({ freq: noteAt(y) * 2, dur: 0.5, gain: 0.013 + Math.min(0.017, born * 0.0003), type: 'sine', attack: 0.012, send: 0.5, pan: panAt(x) }); }
const drops = []; function splash(x, y, n) { if (reduced()) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 5 + Math.random() * 16; drops.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: 0.35 + Math.random() * 0.4 }); } if (drops.length > 140) drops.splice(0, drops.length - 140); }

/* ═════ 잠잠해지면 거두기 ═════
 * 인구가 서른 세대 박자로 두 번 똑같이 되풀이되면 더 새로워질 것이 없다. 남은 무리를 왼쪽부터 하나씩 울리고 이름을 센다. */
let calm = false, reap = null, goalLock = 0, woke = 0, alone = 0; function wake() { calm = false; reap = null; goalLock = 0; woke = gen; alone = 0; }
const still = () => { if (at < 95 || rule > 1) return false; for (let k = 0; k < 60; k++) if (hist[at - k].pop !== hist[at - k - 30].pop) return false; return true; };
function clumps(max = 1e9) { seen.fill(0); const st = [], out = []; for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) { const i = y * N + x; if (!cur[i] || seen[i]) continue; const c = []; st.push(i); seen[i] = 1; while (st.length) { const j = st.pop(); c.push([j % N, (j / N) | 0]); for (const d of [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1]) if (cur[j + d] && !seen[j + d]) { seen[j + d] = 1; st.push(j + d); } } out.push(c); if (out.length >= max) return out; } return out; }
function settle() {
  calm = true; if (!pop) { say('모두 사라졌어요. 문질러서 다시 시작해 보세요.', 8); [7, 4, 0].forEach((k, i) => audio.tone({ freq: 262 * 2 ** (k / 12), at: audio.now + i * 0.16, dur: 0.6, gain: 0.05, type: 'triangle', send: 0.5 })); return; }
  const tally = {}, list = clumps().map((c) => { const k = c.length <= 12 ? SHAPE.get(keyOf(c)) : null; if (k != null) tally[DEX[k][0]] = (tally[DEX[k][0]] || 0) + 1; return { x: c.reduce((q, p) => q + p[0], 0) / c.length + 0.5, y: c.reduce((q, p) => q + p[1], 0) / c.length + 0.5, k, r: Math.sqrt(c.length) }; }).filter((q) => inView(q.x, q.y)).sort((a, b) => a.x - b.x).slice(0, 48);
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => `${n}\u00a0${c}`).join(', '); reap = { list, t: 0, i: 0, step: Math.min(0.11, 3.2 / Math.max(1, list.length)) }; say(`${nf(gen - woke)}세대 만에 잠잠해졌어요. ${top ? `남은 것은 ${top}.` : ''} 문질러 다시 깨워 보세요.`, 1e9); haptic([12, 40, 12]);
}
function reaping(dt) { if (!reap) return; reap.t += dt; while (reap.i < reap.list.length && reap.t > reap.i * reap.step + 0.35) { const q = reap.list[reap.i++]; q.on = 0; audio.tone({ freq: noteAt(q.y) * 2, dur: 0.8, gain: 0.05, type: 'triangle', cutoff: 3400, send: 0.55, pan: panAt(q.x) }); splash(q.x, q.y, 4); if (q.k != null && !found.has(q.k)) meet(q.k, q.x - 1, q.y - 1); if (reap.i === reap.list.length) [0, 4, 7, 12].forEach((k) => audio.tone({ freq: 196 * 2 ** (k / 12), at: audio.now + 0.25, dur: 1.8, gain: 0.045, type: 'triangle', cutoff: 1800, send: 0.6 })); } for (const q of reap.list) if (q.on != null) q.on += dt; }
/* 다음에 찾을 것 */
const HOW = ['세포를 뿌려 두면 저절로 생겨요.', '세포를 뿌려 두면 저절로 생겨요.', '세포를 뿌리다 보면 자주 나와요.', '세포를 뿌리다 보면 가끔 나와요.', '드물게 생겨요. 넓게 문질러 보세요.', '드물게 생겨요. 넓게 문질러 보세요.', '드물게 생겨요. 넓게 문질러 보세요.', '세포 셋이 나란히 서면 깜빡여요.', '아주 드물어요. 두꺼비는 셋씩 두 줄이에요.', '아주 드물어요. 블록 둘이 모서리로 만나요.', '표본에서 글라이더를 골라 문질러 보세요.', '표본에서 우주선을 골라 문질러 보세요.'], ORDER = [7, 0, 1, 10, 2, 11, 3, 6, 4, 5, 8, 9];
function say(t, keep = 0) { if ($('#goal').textContent !== t) $('#goal').textContent = t; goalLock = keep; }
const goal = () => { if (goalLock > 0) return; const k = ORDER.find((i) => !found.has(i)); say(k == null ? '열두 모양을 다 찾았어요. 규칙을 바꾸면 다른 세상이 돼요.' : `${found.size ? '다음은' : '찾아볼 것은'} ${DEX[k][0]}. ${HOW[k]}`); };

/* ═════ 도감: 외따로 떨어진 무리의 모양을 알아본다 ═════ */
const DEX = [['블록', '2o$2o!'], ['벌집', 'b2o$o2bo$b2o!'], ['빵 덩이', 'b2o$o2bo$bobo$2bo!'], ['쪽배', '2o$obo$bo!'], ['함지', 'bo$obo$bo!'], ['연못', 'b2o$o2bo$o2bo$b2o!'], ['배', '2o$obo$b2o!'], ['깜빡이', '3o!'], ['두꺼비', 'b3o$3o!', '2bo$o2bo$o2bo$bo!'], ['봉화', '2o$2o$2b2o$2b2o!'], ['글라이더', 'bo$2bo$3o!', 'obo$b2o$bo!'], ['우주선', 'bo2bo$o$o3bo$4o!', '2b2o$2ob2o$4o$b2o!']];
const keyOf = (c) => { const mx = Math.min(...c.map((p) => p[0])), my = Math.min(...c.map((p) => p[1])); return c.map(([x, y]) => (y - my) * 16 + x - mx).sort((a, b) => a - b).join(); };
const SHAPE = new Map(); DEX.forEach(([, ...rs], i) => rs.forEach((r) => { let c = rle(r); for (let f = 0; f < 2; f++) { for (let k = 0; k < 4; k++) { SHAPE.set(keyOf(c), i); c = c.map(([x, y]) => [-y, x]); } c = c.map(([x, y]) => [-x, y]); } }));
const found = new Set(lab?.load()['game-of-life']?.dex || []), seen = new Uint8Array(SZ), notes = [];
function meet(k, x, y) { found.add(k); lab?.record({ dex: [...found] }); notes.push({ n: DEX[k][0], x: x, y: y, t: 0 }); paintDex(k); splash(x, y, 26); if (!reap) say(`${DEX[k][0]}${jong(DEX[k][0]) ? '을' : '를'} 찾았어요. 열둘 가운데 ${found.size}번째예요.`, 3.2); [0, 4, 7, 12].forEach((q, i) => audio.tone({ freq: 523 * 2 ** (q / 12), type: 'triangle', at: audio.now + i * 0.075, dur: 0.7, gain: 0.07, send: 0.5 })); haptic([8, 30, 14]); }
function census() {
  if (pop > 9000 || rule > 1 || reap || calm || notes.some((n) => n.t < 2)) return; seen.fill(0); const st = [];
  for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) {
    const i = y * N + x; if (!cur[i] || seen[i]) continue; const c = []; st.push(i); seen[i] = 1;
    while (st.length) { const j = st.pop(); c.push([j % N, (j / N) | 0]); for (const d of [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1]) if (cur[j + d] && !seen[j + d]) { seen[j + d] = 1; st.push(j + d); } }
    if (c.length > 12 || c.length < 3) continue; const k = SHAPE.get(keyOf(c)); if (k == null || found.has(k)) continue;
    meet(k, c[0][0], c[0][1]); return;
  }
}
const jong = (t) => (t.charCodeAt(t.length - 1) - 0xac00) % 28 > 0; const icon = (c, w, h) => { const cv = document.createElement('canvas'), mw = Math.max(...c.map((p) => p[0])) + 1, mh = Math.max(...c.map((p) => p[1])) + 1, k = Math.max(1, Math.floor(Math.min(w / (mw + 1), h / (mh + 1), 12))); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = '#b8f25a'; for (const [a, b] of c) x.fillRect(Math.round((w - mw * k) / 2) + a * k, Math.round((h - mh * k) / 2) + b * k, k > 2 ? k - 1 : k, k > 2 ? k - 1 : k); return cv; };
function paintDex(hot = -1) { $('#trail').replaceChildren(...DEX.map(([, q], i) => { const e = icon(rle(q), 40, 40); e.className = `${found.has(i) ? 'got' : ''}${i === hot ? ' hot' : ''}`; return e; })); $('#dex-n').textContent = `${found.size}/${DEX.length}`; $('#dex').replaceChildren(...DEX.map(([n, r], i) => { const d = document.createElement('div'), s = document.createElement('span'); s.textContent = found.has(i) ? n : '아직'; d.className = found.has(i) ? '' : 'no'; d.append(icon(rle(r), 68, 68), s); return d; })); }

/* ═════ 화면 ═════ */
const cam = { x: N / 2, y: N / 2, z: 8, tx: N / 2, ty: N / 2, tz: 8 }; let phase = 1;
const gcv = $('#gl'), gl = shader(gcv), ov = $('#ov'), ox = ov.getContext('2d'); let prog = null, T = null, g2 = null;
const FRAG = `uniform sampler2D uT;uniform vec2 uCam,uRes;uniform float uZ,uPh,uTime,uRect;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec4 tx(ivec2 c){if(c.x<0||c.y<0||c.x>511||c.y>511)return vec4(0);return texelFetch(uT,c,0);}
vec3 glow(float a){vec3 y=vec3(.86,1.,.42),g=vec3(.22,.95,.52),c=vec3(.12,.66,.98),v=vec3(.52,.30,.98),m=vec3(.92,.28,.72);return a<.22?mix(y,g,a/.22):a<.5?mix(g,c,(a-.22)/.28):a<.78?mix(c,v,(a-.5)/.28):mix(v,m,(a-.78)/.22);}
void main(){
  vec2 px=(uv-.5)*uRes;px.y=-px.y;vec2 p=uCam+px/uZ;float vr=uRect>.5?length(px/uRes)*1.22:length(px)/(uRes.x*.5);
  float dr=length(p-256.);
  vec3 bg=mix(vec3(.014,.030,.050),vec3(.030,.066,.088),vn(p*.045)*.75+vn(p*.3)*.2);
  if(uZ>4.){vec2 q=abs(fract(p)-.5);bg+=vec3(.035,.075,.085)*smoothstep(.5-1.1/uZ,.5,max(q.x,q.y))*smoothstep(4.,9.,uZ)*.55;}
  float d=0.,ag=0.,gh=0.,nuc=0.;vec2 g=vec2(0);
  if(uZ>2.4){ivec2 c0=ivec2(floor(p));
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 c=c0+ivec2(i,j);vec4 t=tx(c);float a=mix(t.a,t.r,uPh);vec2 h=vec2(hash(vec2(c)),hash(vec2(c)+9.))-.5;
      vec2 q=p-vec2(c)-.5-h*.1-.03*vec2(sin(uTime*1.7+h.x*20.),cos(uTime*1.4+h.y*20.));float e=exp(-dot(q,q)*3.3);
      gh+=t.b*exp(-dot(q,q)*3.);if(a>.003){float w=a*e;d+=w;ag+=w*max(t.g,.004);g+=-6.6*q*w;vec2 k=q-h*.16;nuc=max(nuc,a*smoothstep(.2,.11,length(k)));}}
    ag/=max(d,.001);}
  else{for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec2 q=p+(vec2(i,j)-.5)*.5/max(uZ,.5);vec4 t=tx(ivec2(floor(q)));float a=mix(t.a,t.r,uPh);d+=a*.25;ag+=a*t.g*.25;gh+=t.b*.25;}ag/=max(d,.001);d=d*.62;}
  float gt=clamp(gh,0.,1.);vec3 col=bg+mix(vec3(.05,.16,.44),vec3(.66,.20,.86),gt*gt)*gt*.66;
  float age=pow(ag,.55),in1=uZ>2.4?smoothstep(.36,.36+.9/uZ+.04,d):clamp(d*1.8,0.,1.);
  vec3 st=glow(age);col+=st*(uZ>2.4?min(d,1.4)*.42:d*.5);vec3 body=st*.86;
  if(uZ>2.4){float rim=1.-smoothstep(.36,.72,d);body*=1.-.42*rim;vec3 n=normalize(vec3(-g*.42,1.));float l=dot(n,normalize(vec3(-.5,-.65,.6)));body*=.78+.34*l;body+=pow(max(l,0.),16.)*.55*step(3.5,uZ);body=mix(body,vec3(1.),nuc*.5*(1.-age*.6)*smoothstep(3.,7.,uZ));}
  body+=vec3(.55,.55,.35)*(1.-smoothstep(0.,.10,age));
  col=mix(col,body,in1);
  float wall=smoothstep(250.,250.6,dr);vec3 glass=vec3(.10,.17,.20)+.5*smoothstep(1.6,.0,abs(dr-252.))+.3*smoothstep(1.2,.0,abs(dr-256.));
  col=mix(col,mix(glass,vec3(.02,.03,.04),smoothstep(257.,258.4,dr)),wall);
  col*=1.-.10*smoothstep(3.5,.0,abs(dr-249.));
  col*=1.-.45*pow(min(vr,1.),3.);if(uRect<.5)col*=1.-smoothstep(.965,1.,vr);
  o=vec4(col,1);}`;
if (gl) { try { prog = gl.program(FRAG); T = gl.texture(N, N, { filter: gl.gl.NEAREST }); } catch (e) { console.warn(e); } }
if (!prog) g2 = gl ? null : gcv.getContext('2d');
const view = fitCanvas(gcv, { maxDpr: 2 }), oview = fitCanvas(ov, { ctx: ox });
const rect = () => Math.abs(view.w - view.h) > 2;
const toCell = (p) => [cam.x + (p.x - view.w / 2) / cam.z, cam.y + (p.y - view.h / 2) / cam.z], toPx = (x, y) => [(x - cam.x) * cam.z + view.w / 2, (y - cam.y) * cam.z + view.h / 2];
const zMin = () => view.w / 540, zMax = 46;
function zoomAt(k, px, py) { const z = clamp(cam.tz * k, zMin(), zMax), cx = cam.tx + (px - view.w / 2) / cam.tz, cy = cam.ty + (py - view.h / 2) / cam.tz; cam.tx = cx - (px - view.w / 2) / z; cam.ty = cy - (py - view.h / 2) / z; cam.tz = z; bound(); }
function bound() { const d = Math.hypot(cam.tx - 256, cam.ty - 256), m = Math.max(0, 262 - view.w / 2 / cam.tz * 0.6); if (d > m) { cam.tx = 256 + ((cam.tx - 256) * m) / d; cam.ty = 256 + ((cam.ty - 256) * m) / d; } }

/* 입력 */
const ptrs = new Map(); let lamp = 0, act = null, tool = 'drop', hover = null; const ripples = [];
function setTool(t) { tool = t; $$('[data-t]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t))); gcv.style.cursor = t === 'pan' ? 'grab' : 'crosshair'; }
function scratch(a, b, v) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5)), r = v ? 0 : Math.max(1, Math.round(9 / cam.z)); for (let k = 0; k <= n; k++) { const x = Math.floor(lerp(a[0], b[0], k / n)), y = Math.floor(lerp(a[1], b[1], k / n)); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) put(x + i, y + j, v); } record(true); }
gcv.addEventListener('pointerdown', (e) => {
  audio.ensure(); gcv.setPointerCapture(e.pointerId); const p = pointIn(gcv, e); ptrs.set(e.pointerId, p); hover = p;
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; act = { pinch: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return; } if (ptrs.size > 2) return;
  if (tool === 'pan' || e.button > 0) { act = { pan: true, p }; return; }
  if (tool === 'drop') { const c = toCell(p); act = { drop: true, p, last: p, c, t: 0 }; aimed = -1; lamp = 1; drop(...c); } else { wake(); const c = toCell(p); act = { ink: tool === 'pen' ? 1 : 0, c }; scratch(c, c, act.ink); audio.noise({ dur: 0.04, freq: act.ink ? 2800 : 900, gain: 0.1 }); }
});
gcv.addEventListener('pointermove', (e) => {
  const p = pointIn(gcv, e); hover = e.pointerType === 'mouse' || ptrs.size ? p : null; if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, p); if (!act) return;
  if (act.pinch) { if (ptrs.size < 2) return; const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; zoomAt(d / act.pinch, mx, my); cam.tx -= (mx - act.mx) / cam.tz; cam.ty -= (my - act.my) / cam.tz; bound(); Object.assign(act, { pinch: d, mx, my }); }
  else if (act.pan) { cam.tx -= (p.x - act.p.x) / cam.tz; cam.ty -= (p.y - act.p.y) / cam.tz; cam.x = cam.tx; cam.y = cam.ty; bound(); act.p = p; }
  else if (act.drop) {
    const c = toCell(p), P = PAT[sel], now = performance.now(), dx = p.x - act.last.x, dy = p.y - act.last.y, far = Math.hypot(dx, dy); lamp = 1;
    if (P.soup) { if (far < 3) return; sprinkle(act.c, c); act.c = c; act.last = p; if (now - act.t > 58) { act.t = now; pluck(c[1], c[0]); splash(c[0], c[1], 3); haptic(3); } }
    else if (far > (Math.max(P.w, P.h) + 4) * cam.z) { const g = P.go; if (g != null) aimed = (Math.round((Math.atan2(dy, dx) - g) / (Math.PI / 2)) + 8) % 4; drop(...c); act.last = p; }
  } else if ('ink' in act) { const c = toCell(p); scratch(act.c, c, act.ink); act.c = c; }
});
const up = (e) => { ptrs.delete(e.pointerId); aimed = -1; if (!ptrs.size) act = null; else if (act?.pinch) act = {}; if (e.pointerType !== 'mouse') hover = null; };
gcv.addEventListener('pointerup', up); gcv.addEventListener('pointercancel', up); gcv.addEventListener('pointerleave', () => { if (!ptrs.size) hover = null; }); gcv.addEventListener('contextmenu', (e) => e.preventDefault());
gcv.addEventListener('wheel', (e) => { e.preventDefault(); const p = pointIn(gcv, e); zoomAt(Math.exp(-e.deltaY * 0.0016), p.x, p.y); }, { passive: false });

/* 조작부 */
let running = true, spd = 1; const SPD = [['느린 속도', 4], ['보통 속도', 13], ['빠른 속도', 45]];
const setRun = (r) => { running = r; $('#run').textContent = r ? '멈추기' : '이어 보기'; };
$('#run').onclick = () => { audio.ensure(); setRun(!running); }; $('#fwd').onclick = () => { audio.ensure(); setRun(false); if (at < hist.length - 1) seek(at + 1); else advance(); paint(); click(); }; $('#back').onclick = () => { audio.ensure(); setRun(false); seek(at - 1); click(); };
const click = () => audio.noise({ dur: 0.02, freq: 3000, gain: 0.12, q: 3 });
$('#spd').onclick = () => { spd = (spd + 1) % 3; $('#spd').textContent = SPD[spd][0]; }; $('#clear').onclick = () => { wipeAll(); paint(); $('#extra').classList.remove('is-open'); };
$$('[data-t]').forEach((b) => { b.onclick = () => setTool(b.dataset.t); });
const openMore = (v) => { $('#extra').classList.toggle('is-open', v); $('#more').setAttribute('aria-expanded', String(v)); if (v) $('#shut').focus(); }; $('#more').onclick = () => openMore(true); $('#shut').onclick = () => openMore(false);
$('#rules').append(...RULES.map((r, i) => Object.assign(document.createElement('button'), { type: 'button', className: 'k-btn', textContent: r.n, title: r.s, onclick: () => setRule(i) })));
const soupIcon = (() => { const r = rng(6), c = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (Math.hypot(x - 4, y - 4) < 4.4 && r() < 0.45) c.push([x, y]); return c; })();
$('#slides').append(...PAT.map((p, i) => { const b = document.createElement('button'), s = document.createElement('span'); s.textContent = p.n; b.type = 'button'; b.className = 'slide'; b.append(icon(p.c || soupIcon, 184, 88), s); b.onclick = () => { audio.ensure(); if (sel === i && p.c) { turn = (turn + 1) % 4; } else { sel = i; turn = 0; } pick(); setTool('drop'); click(); }; return b; }));
function pick() { $$('.slide').forEach((b, i) => b.setAttribute('aria-pressed', String(i === sel))); $('#about').textContent = PAT[sel].d + (PAT[sel].c ? ' 다시 누르면 90도 돌아가요.' : ''); }
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') openMore(false); if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter') || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(), m = 60 / cam.tz;
  if (k === ' ') setRun(!running); else if (k === 'arrowright') $('#fwd').click(); else if (k === 'arrowleft') $('#back').click(); else if (k === 'enter') { audio.ensure(); drop(cam.x, cam.y); } else if (k === 'r') turn = (turn + 1) % 4; else if (k === '+' || k === '=') zoomAt(1.25, view.w / 2, view.h / 2); else if (k === '-') zoomAt(0.8, view.w / 2, view.h / 2);
  else if ('wasd'.includes(k)) { cam.ty += (k === 's') * m - (k === 'w') * m; cam.tx += (k === 'd') * m - (k === 'a') * m; bound(); } else return; e.preventDefault();
});
audio.bindMute($('#mute'));

/* 인구 그래프이자 시간 막대 */
const gc = $('#graph'), gx = gc.getContext('2d'); let gv = null, scrub = false; gv = fitCanvas(gc, { ctx: gx, onResize: () => { if (gv) paint(); } });
function paint() {
  $('#gen').textContent = nf(gen); $('#pop').textContent = nf(pop); if (!gv) return; const { w, h } = gv; gx.clearRect(0, 0, w, h); gx.strokeStyle = 'rgba(90,190,190,.16)'; gx.lineWidth = 1; gx.beginPath(); for (let x = 0; x < w; x += 14) { gx.moveTo(x + 0.5, 0); gx.lineTo(x + 0.5, h); } for (let y = 0; y < h; y += 14) { gx.moveTo(0, y + 0.5); gx.lineTo(w, y + 0.5); } gx.stroke();
  const n = Math.max(240, hist.length), m = Math.max(40, ...hist.map((q) => q.pop)) * 1.12, X = (i) => (i / (n - 1)) * (w - 8) + 4, Y = (p) => h - 5 - (p / m) * (h - 12);
  if (hist.length > 1) { gx.beginPath(); hist.forEach((q, i) => gx.lineTo(X(i), Y(q.pop))); gx.strokeStyle = '#b8f25a'; gx.lineWidth = 2; gx.lineJoin = 'round'; gx.stroke(); gx.lineTo(X(hist.length - 1), h); gx.lineTo(X(0), h); gx.fillStyle = 'rgba(184,242,90,.14)'; gx.fill(); }
  if (at >= 0) { gx.fillStyle = '#fff'; gx.fillRect(X(at) - 1, 0, 2, h); gx.beginPath(); gx.arc(X(at), Y(hist[at].pop), 5, 0, 7); gx.fill(); } gc.setAttribute('aria-valuetext', `${gen}세대, 세포 ${pop}개`);
}
const scrubTo = (e) => { const p = pointIn(gc, e), n = Math.max(240, hist.length); seek(((p.x - 4) / (gv.w - 8)) * (n - 1)); };
gc.addEventListener('pointerdown', (e) => { audio.ensure(); gc.setPointerCapture(e.pointerId); scrub = true; setRun(false); scrubTo(e); }); gc.addEventListener('pointermove', (e) => { if (scrub) { const was = at; scrubTo(e); if (at !== was && at % 4 === 0) click(); } }); for (const n of ['pointerup', 'pointercancel']) gc.addEventListener(n, () => { scrub = false; });

/* 겹쳐 그리기: 눈금, 스포이트 미리보기, 물결, 발견 표시 */
function overlay(dt) {
  const { w, h } = oview, x = ox; x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(190,235,230,.3)'; x.lineWidth = 1; x.beginPath();
  if (!rect()) for (const s of [-1, 1]) { x.moveTo(w / 2 + s * w * 0.36, h / 2); x.lineTo(w / 2 + s * w * 0.485, h / 2); x.moveTo(w / 2, h / 2 + s * h * 0.36); x.lineTo(w / 2, h / 2 + s * h * 0.485); for (let i = 0; i < 9; i++) { const q = w * (0.36 + i * 0.0139), l = i % 4 ? 4 : 8; x.moveTo(w / 2 + s * q, h / 2 - l); x.lineTo(w / 2 + s * q, h / 2 + l); x.moveTo(w / 2 - l, h / 2 + s * q); x.lineTo(w / 2 + l, h / 2 + s * q); } } x.stroke();
  lamp = act?.drop || act?.ink ? 1 : Math.max(0, lamp - dt * 3); if (lamp > 0 && hover) lampAt = hover; if (lamp > 0 && lampAt) { const R = 90, g = x.createRadialGradient(lampAt.x, lampAt.y, 0, lampAt.x, lampAt.y, R); g.addColorStop(0, `rgba(214,255,150,${0.42 * lamp})`); g.addColorStop(0.35, `rgba(120,240,170,${0.17 * lamp})`); g.addColorStop(1, 'rgba(60,200,200,0)'); x.fillStyle = g; x.fillRect(lampAt.x - R, lampAt.y - R, R * 2, R * 2); }
  for (const q of drops) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 2.5 * dt; q.vy *= 1 - 2.5 * dt; const k = 1 - q.t / q.l; if (k <= 0) continue; const [a, b] = toPx(q.x, q.y); x.globalAlpha = k; x.fillStyle = '#e4ffa6'; x.beginPath(); x.arc(a, b, 0.8 + 2.4 * k, 0, 7); x.fill(); } x.globalAlpha = 1; for (let i = drops.length; i--;) if (drops[i].t > drops[i].l) drops.splice(i, 1);
  if (reap) for (const q of reap.list) if (q.on != null && q.on < 4) { const [a, b] = toPx(q.x, q.y), k = clamp(q.on / 0.3), al = clamp((4 - q.on) / 1.2), R = (q.r * 0.75 + 1) * cam.z * (2 - k); x.globalAlpha = al * k; x.strokeStyle = q.k == null ? '#9adfe8' : `hsl(${(q.k * 47 + 70) % 360} 95% 72%)`; x.lineWidth = 2; x.beginPath(); x.arc(a, b, R, 0, 7); x.stroke(); if (q.on < 0.5) { x.globalAlpha = 0.5 * (1 - q.on / 0.5); x.fillStyle = '#fff'; x.fill(); } x.globalAlpha = 1; }
  for (const r of ripples) { r.t += dt / 0.8; const [a, b] = toPx(r.x, r.y); for (const k of [0, 0.2]) { const t = r.t - k; if (t < 0 || t > 1) continue; x.strokeStyle = `rgba(214,255,150,${0.85 * (1 - t)})`; x.lineWidth = 3 * (1 - t) + 0.5; x.beginPath(); x.arc(a, b, 8 + t * 70, 0, 7); x.stroke(); } } while (ripples.length && ripples[0].t > 1.3) ripples.shift();
  if (hover && tool === 'drop' && !act?.pinch && matchMedia('(hover: hover)').matches) {
    const [cx, cy] = toCell(hover).map(Math.floor), z = cam.z; x.fillStyle = 'rgba(214,255,150,.55)'; if (PAT[sel].soup) { const [a, b] = toPx(cx + 0.5, cy + 0.5); x.beginPath(); x.arc(a, b, 6.5 * z, 0, 7); x.fillStyle = 'rgba(214,255,150,.14)'; x.fill(); } else for (const [i, j] of turned()) { const [a, b] = toPx(cx + i, cy + j); x.fillRect(a + 0.5, b + 0.5, Math.max(1, z - 1), Math.max(1, z - 1)); }
    x.save(); x.translate(hover.x, hover.y - 4); x.rotate(0.5); x.fillStyle = 'rgba(214,232,236,.75)'; x.strokeStyle = 'rgba(50,60,70,.75)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-1.5, 0); x.lineTo(-4.5, -26); x.lineTo(-4.5, -62); x.lineTo(4.5, -62); x.lineTo(4.5, -26); x.lineTo(1.5, 0); x.closePath(); x.fill(); x.stroke(); x.fillStyle = 'rgba(178,60,130,.75)'; x.beginPath(); x.moveTo(-1, -2); x.lineTo(-3.5, -26); x.lineTo(-3.5, -40); x.lineTo(3.5, -40); x.lineTo(3.5, -26); x.lineTo(1, -2); x.fill(); x.fillStyle = '#8a3b2c'; x.beginPath(); x.roundRect(-8, -92, 16, 32, 7); x.fill(); x.stroke(); x.restore();
  }
  for (const n of notes) { n.t += dt; const [a, b] = toPx(n.x + 1, n.y + 1), al = clamp(Math.min(n.t * 5, (2.4 - n.t) * 3)); if (al <= 0 || a < 20 || b < 20 || a > w - 20 || b > h - 20) continue; const r = Math.max(16, cam.z * 3.4); x.globalAlpha = al; x.strokeStyle = '#ffe27a'; x.lineWidth = 3; x.beginPath(); x.ellipse(a, b, r * 1.1, r, 0.3, 0.2, 6.5); x.stroke(); x.font = '400 34px "Nanum Pen Script"'; x.lineWidth = 5; x.strokeStyle = 'rgba(4,14,20,.9)'; x.fillStyle = '#ffe27a'; x.textAlign = 'center'; const ty = b - r - 10 < (rect() ? 88 : 40) ? b + r + 24 : b - r - 10, tx = clamp(a, 80, w - 80); x.strokeText(`${n.n} 발견`, tx, ty); x.fillText(`${n.n} 발견`, tx, ty); x.globalAlpha = 1; } while (notes.length && notes[0].t > 2.5) notes.shift();
}

let acc = 0, cens = 0, lampAt = null, intro = reduced() ? 9 : 0;
loop({
  render(_, dt, t) {
    alone += act || calm || !running ? 0 : dt; const hurry = spd === 1 && !calm && alone > 9 && !reduced(); if (hurry && alone - dt <= 9) say('잠잠해질 때까지 빨리 돌려 볼게요. 만지면 다시 천천히 가요.', 4); const rate = hurry ? lerp(13, 56, clamp((alone - 9) / 5)) : SPD[spd][1]; // 손을 떼고 두면 끝이 보이도록 빨라진다
    if (running && !scrub && !('ink' in (act || {}))) { acc = Math.min(acc + dt * rate, 4); let k = 0; while (acc >= 1 && k++ < 3) { acc -= 1; advance(); if (k === 1 || rate < 30) hum(); } if (k) paint(); }
    if (intro < 1 && running && !act && dt < 0.2) { const q = (u) => [cam.x + Math.sin(u * 7.2) * 16 * (0.5 + u), cam.y + (u - 0.5) * 34 * (view.h / view.w > 1.05 ? 1.25 : 1)], a = q(intro); intro = Math.min(1, intro + dt / 1.1); sprinkle(a, q(intro)); { lampAt = Object.fromEntries(['x', 'y'].map((n, i) => [n, toPx(...q(intro))[i]])); lamp = 1; } } else if (act) intro = 1;
    reaping(dt); goalLock -= dt;
    phase = running && rate < 30 && !reduced() ? clamp(acc * 1.6) : 1; cens += dt; if (cens > 0.5) { cens = 0; census(); if (running && !calm && still()) settle(); goal(); }
    cam.x = damp(cam.x, cam.tx, 14, dt); cam.y = damp(cam.y, cam.ty, 14, dt); cam.z = damp(cam.z, cam.tz, 14, dt);
    if (prog) { const G = gl.gl; if (texDirty) { texDirty = false; G.activeTexture(G.TEXTURE0); G.bindTexture(G.TEXTURE_2D, T); G.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, N, N, G.RGBA, G.UNSIGNED_BYTE, tex); } gl.draw(prog, { uT: T, uCam: [cam.x, cam.y], uRes: [gcv.width, gcv.height], uZ: cam.z * view.dpr, uPh: phase, uTime: reduced() ? 0 : t, uRect: rect() ? 1 : 0 }); }
    else if (g2) { const d = view.dpr; g2.setTransform(1, 0, 0, 1, 0, 0); g2.fillStyle = '#071018'; g2.fillRect(0, 0, gcv.width, gcv.height); g2.scale(d, d); for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) { const i = y * N + x; if (cur[i]) { const [a, b] = toPx(x, y); g2.fillStyle = age[i] < 20 ? '#c8f56a' : age[i] < 90 ? '#2fb0f0' : '#8a56f0'; g2.fillRect(a, b, cam.z - 0.5, cam.z - 0.5); } } }
    overlay(dt);
  }
});

/* 시작 장면: 보이지 않는 손이 물결을 한 번 그린다. 그 길에서 세포가 터져 나온다 */
setRule(0); setTool('drop'); paintDex(); wipeAll(); cam.z = cam.tz = Math.max(5.2, view.w / 58); if (reduced()) for (let i = 0; i < 20; i++) sprinkle([cam.x + Math.sin(i * 0.36) * 14, cam.y + i * 1.7 - 17], [cam.x + Math.sin(i * 0.36 + 0.36) * 14, cam.y + i * 1.7 - 15.3]); pick(); goal(); paint();
window.__lab = { DEX, still, settle, get calm() { return calm; }, get reap() { return reap?.list.length || 0; }, get goal() { return $('#goal').textContent; }, wipe: wipeAll, drop(i, x, y) { sel = i; turn = 0; drop(x, y, true); }, run: setRun, live(n) { for (let i = 0; i < n; i++) advance(); }, adv(n) { for (let i = 0; i < n; i++) step(); }, rule: setRule, seek, cells() { const o = []; for (let i = 0; i < SZ; i++) if (cur[i]) o.push([i % N, (i / N) | 0]); return o; }, cam, get s() { return { gen, pop, at, hist: hist.length, running, rule, found: found.size, gl: !!prog, z: cam.tz }; } };
