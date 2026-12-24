import * as THREE from '../lib/three.js';
import { $, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic } from '../lib/kit.js';
import { Impact, PLACES, RINGS, PRESETS, sig, sci, koBig, fmtTNT, fmtLen, fmtYears, matName, haversineKm, placeName, KM_LAT, kmLon } from './model.js';
import * as D from './scene.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요

const V3 = THREE.Vector3, cv = $('#cv'), IDS = Object.keys(RINGS);
const INK = { crater: '#4a3a2c', fireball: '#d79a12', clothes: '#d9601a', burn3: '#c03a1c', burn2: '#e0854a', p273: '#8f1414', p42: '#cf2f4a', p27: '#8a3fa0', trees: '#2f8a48', p7: '#2461a8', quake: '#8a7200' };
const TAG = { crater: '분화구', fireball: '불덩이 안', clothes: '옷에 불', burn3: '3도 화상', burn2: '2도 화상', p273: '철골 건물 붕괴', p42: '내력벽 건물 붕괴', p27: '목조 건물 붕괴', trees: '나무 쓰러짐', p7: '유리창 깨짐', quake: '강한 지진동' };
const state = { L0: 50, rho: 3000, v: 20, angle: 45, rhoT: 2500, gz: { lat: 37.5663, lon: 126.9779 }, preset: null };
const ear = { lat: 37.4016, lon: 126.9228 };
let res = null, mode = 'set';

/* ---------- 주소에 담긴 조건 ---------- */
(() => {
  const q = new URLSearchParams(location.hash.slice(1)), num = (k, lo, hi) => { const x = parseFloat(q.get(k)); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null; };
  const L0 = num('d', 1, 20000); if (L0) state.L0 = L0; const rho = num('rho', 500, 8000); if (rho) state.rho = rho; const v = num('v', 11, 72); if (v) state.v = v; const a = num('a', 5, 90); if (a) state.angle = a; const rt = num('t', 2500, 2750); if (rt) state.rhoT = rt === 2750 ? 2750 : 2500;
  const lat = num('lat', -85, 85), lon = num('lon', -180, 180); if (lat !== null && lon !== null) state.gz = { lat, lon }; const p = q.get('p'); if (p && PRESETS.some((x) => x.id === p)) state.preset = p;
})();
function writeHash() { const q = new URLSearchParams({ d: +state.L0.toPrecision(4), rho: state.rho, v: state.v, a: state.angle, t: state.rhoT, lat: state.gz.lat.toFixed(4), lon: state.gz.lon.toFixed(4) }); if (state.preset) q.set('p', state.preset); history.replaceState(null, '', `#${q}`); }
const ringR = (id) => res.rings.find((x) => x.id === id)?.r || 0;

/* ---------- 글로 보여 주는 결과 ---------- */
function verdict() {
  const { en, crater: cr } = res, blastE = en.crater ? en.Ei : en.Eair, glass = ringR('p7'), wood = ringR('p27'); let title, text;
  if (en.airburst) {
    title = `고도 ${sig(en.zb / 1000, 2)} km 상공에서 터져요`;
    if (glass > 0) text = `${fmtTNT(blastE)}의 폭발이 하늘에서 일어나 분화구는 생기지 않지만, 유리창은 반경 ${fmtLen(glass)}까지 깨져요.` + (wood > 0 ? ` 반경 ${fmtLen(wood)} 안의 목조 건물은 거의 무너져요.` : '');
    else if (blastE > .05 * Impact.MT) text = `${fmtTNT(blastE)}가 높은 하늘에서 풀려요. 이 모델로는 지상 과압이 유리창 기준(6.9 kPa)에 못 미치지만, 비슷한 규모였던 첼랴빈스크(약 500 kt, 고도 약 30 km)에서는 실제로 넓은 지역 유리창이 깨졌어요. 이렇게 높은 폭발에서는 이 식이 피해를 작게 내요.`;
    else text = '하늘을 가르는 아주 밝은 불덩이(화구)로 보이고, 땅에는 큰 피해가 없어요. 작은 운석 조각이 떨어질 수 있어요.';
  } else {
    title = `${state.L0 >= 1000 ? '대기를 뚫고 ' : ''}지름 ${fmtLen(cr.Dfr)} 분화구가 생겨요`; const parts = [], b3 = ringR('burn3');
    if (res.field) parts.push('부서진 조각 무리가 넓게 흩어져 떨어져, 분화구 하나 대신 여러 개가 생길 수 있어요.');
    if (b3 > 0 && glass > 0) parts.push(`열복사만으로 반경 ${fmtLen(b3)} 안에서 3도 화상을 입고, 유리창은 반경 ${fmtLen(glass)}까지 깨져요.`); else if (b3 > 0) parts.push(`열복사만으로 반경 ${fmtLen(b3)} 안에서 3도 화상을 입어요.`); else if (glass > 0) parts.push(`유리창은 반경 ${fmtLen(glass)}까지 깨져요.`);
    if (res.M >= 5) parts.push(`땅은 규모 ${res.M.toFixed(1)} 지진처럼 흔들려요.`); if (!parts.length) parts.push('분화구 바로 주변을 빼면 큰 피해는 없어요.');
    text = parts.join(' '); if (res.Mt >= 1e5) text += ' 먼지와 기후 변화 같은 전 지구적 영향은 이 계산에 들어 있지 않아요.';
  }
  return { title, text };
}
function renderSheet() {
  const { en, crater: cr } = res, hiro = res.E0 / (15 * Impact.KT), rows = [];
  rows.push(['충돌 에너지', fmtTNT(res.E0), `${sci(res.E0)} J · 히로시마 원폭(약 15 kt)의 ${hiro >= 1 ? koBig(hiro) + '배' : sig(hiro * 100, 2) + '%'}`]);
  rows.push(['대기권 통과', ...(en.skipped ? ['거의 그대로 통과', '지름 1 km 이상은 대기가 거의 막지 못해요'] : en.airburst ? [`고도 ${sig(en.zb / 1000, 2)} km 폭발`, `${sig(en.zStar / 1000, 2)} km에서 부서지기 시작 · 에너지 ${Math.round(en.Eair / en.E0 * 100)}%를 공중에서 방출`] : en.breakup ? ['조각 무리로 충돌', `${sig(en.zStar / 1000, 2)} km에서 부서짐 · 땅에 닿는 속도 ${sig(en.vi / 1000, 2)} km/s`] : ['부서지지 않고 충돌', `땅에 닿는 속도 ${sig(en.vi / 1000, 2)} km/s (대기에서 ${Math.round(en.Eair / en.E0 * 100)}% 손실)`])]);
  rows.push(['분화구', ...(cr ? [`지름 ${fmtLen(cr.Dfr)}`, `${cr.complex ? '복합 분화구' : '단순 분화구'} · 깊이 ${fmtLen(cr.dfr)}${res.field ? ' · 조각이 흩어져 여러 개로 생길 수 있음' : ''}`] : ['없음', '공중에서 터져 분화구가 생기지 않아요'])]);
  rows.push(['지진 규모 환산', ...(cr ? [`규모 ${res.M.toFixed(1)}`, '지진파 효율 10⁻⁴ 가정 (Gutenberg–Richter 관계)'] : ['–', '땅을 직접 때리지 않아 계산하지 않아요'])]);
  rows.push(['이만한 충돌은', fmtYears(res.rec), '지구 어딘가에 평균 한 번 (에너지 기준)']);
  rows.push(['불덩이(파이어볼) 반지름', ...(res.Rf ? [fmtLen(res.Rf), '열복사가 가장 셀 때의 크기 (식 32)'] : ['–', en.crater ? '충돌 속도 15 km/s 미만: 증기 불덩이가 거의 없음' : '공중폭발의 열복사는 이 모델에서 계산하지 않아요'])]);
  $('#stats').innerHTML = rows.map(([k, v, s]) => `<div><dt>${k}</dt><dd>${v}<small>${s}</small></dd></div>`).join('');
  $('#gz-name').textContent = `떨어지는 곳: ${placeName(state.gz)}`; $('#cond').textContent = `지름 ${fmtLen(state.L0)} · 밀도 ${state.rho.toLocaleString('ko-KR')} kg/m³ · 초속 ${sig(state.v, 4)} km · ${sig(state.angle, 3)}° (지면 기준)`;
  $('#preset-note').textContent = PRESETS.find((x) => x.id === state.preset)?.note || '';
  // 고도 그림
  const top = Math.max(60, Math.ceil(((en.zStar || 0) / 1000 + 8) / 20) * 20), y = (km) => clamp(km / top) * 100; let h = '';
  for (let k = 0; k <= top; k += 20) h += `<i style="bottom:${y(k)}%"></i><em style="bottom:${y(k)}%">${k}</em>`; if (($('#sheet').clientWidth || innerWidth) > 480 && ![en.breakup ? en.zStar / 1000 : 0, en.airburst ? en.zb / 1000 : 0].some((q) => Math.abs(q - 11) < top * .08)) h += `<q style="bottom:${y(11)}%">여객기 순항 약 10–12 km</q>`;
  const mk = (km, c, t) => `<p style="bottom:${y(km)}%;--c:${c}"><span><b>${sig(km, 3)} km</b>${t}</span></p>`;
  if (en.skipped) h += mk(0, '#6b5b4a', '대기가 막지 못하고 그대로 땅을 때림'); else if (!en.breakup) h += mk(0, '#6b5b4a', `부서지지 않고 땅에 충돌 (${sig(en.vi / 1000, 2)} km/s)`);
  else { h += mk(en.zStar / 1000, '#f0b13a', '공기 압력에 부서지기 시작'); h += en.airburst ? mk(en.zb / 1000, '#e2512a', `팬케이크처럼 퍼져 폭발 (${fmtTNT(en.Eair)})`) : mk(0, '#e2512a', `조각 무리가 땅에 충돌 (${sig(en.vi / 1000, 2)} km/s)`); }
  $('#alt').innerHTML = h;
  const list = IDS.filter((id) => res.rings.some((x) => x.id === id)).map((id) => ({ id, r: ringR(id) })).sort((a, b) => a.r - b.r), live = list.filter((x) => x.r > 0), got = new Map(live.map((x) => [x.id, []]));
  for (const p of PLACES) { const d = haversineKm(state.gz, p) * 1000, hit = live.find((x) => d <= x.r); if (hit) got.get(hit.id).push(p.name); }
  $('#rings').innerHTML = list.map((x) => { const R = RINGS[x.id], n = got.get(x.id) || [], t = x.r >= 1e7 ? '이 거리에서는 지구 곡률 때문에 식이 맞지 않아요 (논문: 1만 Mt 이상은 2–5배 과대평가 가능)' : x.r > 0 ? n.join(', ') || '표시한 장소 중 여기에 처음 드는 곳 없음' : '이 피해 기준에 닿는 곳 없음'; return `<li class="${x.r > 0 ? '' : 'none'}" style="--c:${INK[x.id]}"><i></i><b>${R.name}<small>${R.desc}</small></b><strong class="k-num">${x.r > 0 ? '반경 ' + fmtLen(x.r) : '–'}</strong><p>${t}</p></li>`; }).join('');
}
const showBest = () => { const b = window.WonderLab?.load?.()[window.WonderLab.slug || 'asteroid']?.best; $('#best').textContent = b?.mt ? `내가 떨어뜨린 가장 큰 에너지: ${fmtTNT(b.mt * Impact.MT)}` : ''; };

/* ---------- 조건 ---------- */
const niceD = (t) => { const raw = 10 ** t, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; let b = 1; for (const s of [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10]) if (Math.abs(s - m) < Math.abs(b - m)) b = s; return +(b * p).toPrecision(3); };
function sync() {
  $('#in-d').value = Math.log10(state.L0); $('#in-v').value = state.v; $('#in-a').value = state.angle;
  $('#out-d').textContent = fmtLen(state.L0); $('#out-v').textContent = `${sig(state.v, 4)} km/s`; $('#out-a').textContent = `${sig(state.angle, 3)}°`;
  $('#in-d').setAttribute('aria-valuetext', `지름 ${fmtLen(state.L0)}`); $('#in-v').setAttribute('aria-valuetext', `초속 ${sig(state.v, 4)} km`); $('#in-a').setAttribute('aria-valuetext', `${sig(state.angle, 3)}도`);
  const s = $('#sel-rho'); s.querySelector('[data-x]')?.remove(); if (![1000, 3000, 8000].includes(state.rho)) { const o = new Option(`${matName(state.rho)} ${state.rho.toLocaleString('ko-KR')} kg/m³`, state.rho); o.dataset.x = 1; s.add(o); } s.value = state.rho; $('#sel-rt').value = state.rhoT;
  for (const b of $('#presets').children) b.setAttribute('aria-pressed', String(b.dataset.id === state.preset));
}
let G = null; // 3D 쪽 (없으면 글자만)
function update(quiet) { res = Impact.scenario(state); sync(); writeHash(); if (!$('#sheet').hidden) renderSheet(); if (mode !== 'set') setMode('set'); G?.changed(quiet); }
function setMode(m) { mode = m; document.body.dataset.mode = m; $('#console').hidden = m !== 'set'; $('#run').hidden = m !== 'run'; $('#result').hidden = m !== 'done'; G?.mode(m); }
const tick = () => { audio.ensure(); audio.noise({ dur: .02, gain: .05, freq: 3200, q: 3 }); };
$('#in-d').oninput = (e) => { state.L0 = niceD(+e.target.value); state.preset = null; tick(); update(); }; $('#in-v').oninput = (e) => { state.v = +e.target.value; state.preset = null; tick(); update(); }; $('#in-a').oninput = (e) => { state.angle = +e.target.value; state.preset = null; tick(); update(); };
$('#sel-rho').onchange = (e) => { state.rho = +e.target.value; state.preset = null; tick(); update(); }; $('#sel-rt').onchange = (e) => { state.rhoT = +e.target.value; state.preset = null; tick(); update(); };
$('#presets').innerHTML = PRESETS.map((p) => `<button type="button" data-id="${p.id}" aria-pressed="false">${p.name}<small>${p.sub}</small></button>`).join('');
$('#presets').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const p = PRESETS.find((x) => x.id === b.dataset.id); Object.assign(state, { L0: p.L0, rho: p.rho, v: p.v, angle: p.angle, rhoT: p.rhoT, preset: p.id }); tick(); update(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
const openSheet = (from) => { $('#sheet').hidden = false; renderSheet(); showBest(); $('#sheet').scrollTop = 0; $('#b-close').focus(); openSheet.from = from; }, closeSheet = () => { $('#sheet').hidden = true; openSheet.from?.focus(); };
for (const id of ['#b-info', '#b-info2']) $(id).onclick = (e) => openSheet(e.currentTarget); $('#b-close').onclick = closeSheet; addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
$('#btn-launch').onclick = () => launch(); $('#b-back').onclick = () => { setMode('set'); $('#btn-launch').focus(); }; audio.bindMute($('#b-mute'));
$('#btn-share').onclick = () => {
  const { en, crater: cr } = res, p = PRESETS.find((x) => x.id === state.preset), g = ringR('p7'), glass = g > 0 ? `, 유리창은 반경 ${fmtLen(g)}까지 깨져요.` : '.';
  const head = `${p ? p.name + ' 조건으로 ' : ''}지름 ${fmtLen(state.L0)} ${matName(state.rho)} 소행성이 초속 ${sig(state.v, 3)} km로 ${placeName(state.gz)}에 떨어지면`;
  window.WonderLab?.share({ title: '소행성 충돌 시뮬레이터 · 이상한 실험실', text: `${head} → ${en.airburst ? `고도 ${sig(en.zb / 1000, 2)} km에서 ${fmtTNT(en.Eair)} 폭발` : `에너지 ${fmtTNT(res.E0)}, 지름 ${fmtLen(cr.Dfr)} 분화구`}${glass} (Collins 외 2005 모델 추정)`, url: location.href });
};
function launch() {
  if (mode === 'run') return; audio.ensure(); window.WonderLab?.record?.({ mt: res.Mt }, (b, c) => c.mt > b.mt);
  if (G) G.launch(); else { setMode('done'); const v = verdict(); $('#v-title').textContent = v.title; $('#v-text').textContent = v.text; $('#v-ear').hidden = true; }
}

/* ---------- 충격파가 닿는 시각: 과압으로 구한 충격파 속도를 거리로 적분 ---------- */
function arrival(E) {
  const s = [0], t = [0]; let a = 0; for (let i = 0; i <= 260; i++) { const x = .05 * 10 ** (i / 260 * 5.6), p = Impact.overpressure(E, x * 1000, 0), U = .33 * Math.sqrt(1 + 6 * p / 7e5), prev = s.at(-1); a += (x - prev) / U; s.push(x); t.push(a); }
  const at = (X, A, B) => { let i = 1; while (i < A.length - 1 && A[i] < X) i++; const k = (X - A[i - 1]) / (A[i] - A[i - 1]); return B[i - 1] + (B[i] - B[i - 1]) * k; };
  return { time: (d) => at(d, s, t), dist: (x) => at(x, t, s) };
}
const fmtT = (s) => (s < 60 ? `${Math.round(s)}초` : s < 3600 ? `${Math.floor(s / 60)}분 ${Math.round(s % 60)}초` : `${Math.floor(s / 3600)}시간 ${Math.floor(s % 3600 / 60)}분`);

let R = null; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { /* 글자만 */ }
if (!R) { $('#nogl').hidden = false; $('.tools').hidden = true; $('#hint').hidden = true; res = Impact.scenario(state); sync(); } else { G = stage(); update(true); }

function stage() {
  const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .96; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const W = D.build(R, small), { U } = W, cam = new THREE.PerspectiveCamera(34, 1, 1, 1000), nm = $('#names'), nx = nm.getContext('2d');
  const C = { th: .2, ph: .76, d: 90, x: 0, z: 0, y: 1, w: { th: .2, ph: .76, R: 24, x: 0, z: 0 }, user: 0 };
  const AZ = new V3(-.88, 0, -.48).normalize(), gz = new V3(), ev = new V3(), dirV = new V3(), burst = new V3();
  let gust = 0, lean = 0, tilt = 0, turn = 0, view = null, sheetK = 1, run = null, preview = 1, k = 1, dirty = 4, shake = 0, down = 0, hole = 0, free = { x: 0, y: 0, w: 1, h: 1 }, onT = new Float32Array(D.NR), room = 1;
  IDS.forEach((id, i) => U.uRC.value[i].set(INK[id]));
  const resize = (w, h, dpr) => { R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; layout(); }; view = fitCanvas(cv, { adapt: true }); // three가 캔버스 크기를 다시 정한다
  let seen = ''; const fit = () => { const s = `${view.w},${view.h},${view.dpr}`; if (s !== seen) { seen = s; resize(view.w, view.h, view.dpr); const p = Math.min(devicePixelRatio || 1, 2); nm.width = view.w * p; nm.height = view.h * p; nx.setTransform(p, 0, 0, p, 0, 0); } };
  function layout() { const w = view.w, h = view.h, p = [$('#console'), $('#run'), $('#result')].find((q) => !q.hidden)?.getBoundingClientRect(); const side = w > h && w > 600; free = side ? { x: 0, y: 0, w: p ? p.left : w, h } : { x: 0, y: w < 361 ? 84 : 96, w, h: (p ? p.top : h) - (w < 361 ? 84 : 96) };  }
  const largest = () => Math.max(0, ...res.rings.map((x) => x.r)) / 1000;
  const setR = (r) => { C.w.R = clamp(r, 3, 1900); };
  function frameAll() { const [x, z] = [gz.x, gz.z], big = Math.min(largest(), 1900), far = !D.inside(x, z) || big > 60; C.w.x = far ? x : x * .35; C.w.z = far ? z : z * .35; setR(Math.max(24, big * 1.05)); }
  function rest() { const far = !D.inside(gz.x, gz.z), big = Math.min(largest(), 1900); C.w.x = far || big > 90 ? gz.x : 0; C.w.z = far || big > 90 ? gz.z : 0; setR(far ? Math.max(30, big) : big > 60 ? big * 1.04 : 23.5); }
  function place() { const [x, z] = D.toXZ(state.gz.lat, state.gz.lon); gz.set(x, D.surf(x, z), z); const [a, b] = D.toXZ(ear.lat, ear.lon); ev.set(a, D.surf(a, b), b); const an = state.angle * Math.PI / 180; dirV.set(AZ.x * Math.cos(an), Math.sin(an), AZ.z * Math.cos(an)); burst.copy(gz); if (res.en.airburst) burst.y += res.en.zb / 1000; U.uGZ.value.set(x, z); }
  const MAT = (rho) => (rho >= 7000 ? { c: '#5b5a5c', m: .85, r: .42 } : rho <= 1200 ? { c: '#b9d3dc', m: .05, r: .3 } : { c: '#6d5b4b', m: 0, r: .95 });
  function changed(quiet) {
    place(); IDS.forEach((id, i) => { U.uR.value[i] = ringR(id) / 1000; }); const m = MAT(state.rho); W.rock.material.color.set(m.c); W.rock.material.metalness = m.m; W.rock.material.roughness = m.r; if (!C.user || quiet) rest(); else if (largest() > 60 && C.w.R < largest() * .5) rest(); dirty = 3;
  }

  /* ---------- 떨어뜨리기 ---------- */
  function launchIt() {
    place(); const E = res.en.airburst ? res.en.Eair : res.en.Ei, zb = res.en.airburst ? res.en.zb / 1000 : 0, A = arrival(E), rmax = Math.max(1, ...res.rings.filter((x) => !/burn|clothes|quake|crater|fireball/.test(x.id)).map((x) => Math.min(x.r / 1000, 1800))), de = Math.hypot(ev.x - gz.x, ev.z - gz.z), tEar = A.time(Math.hypot(de, zb)), end = Math.max(A.time(Math.hypot(rmax, zb)) * 1.04, A.time(Math.hypot(Math.min(22, 30), zb)), tEar < A.time(Math.hypot(rmax, zb)) * 4 ? tEar * 1.08 : 0, 6);
    run = { E, zb, A, de, tEar, tQ: res.M ? de / 5 : 0, end, N: Math.max(1, end / (reduced() ? 5 : 11)), t: -3.1, w: 0, real: false, slow: 0, beat: 0, near: 0, fr: 0, ph: C.w.ph, big: clamp(Math.log10(E / Impact.MT + 1e-6) / 4 + .55, .12, 2), heard: false, felt: false, lit: false };
    onT.fill(0); down = 1; C.user = 0; setMode('run'); frameAll(); run.fr = C.w.R; run.near = run.fr; if (!reduced()) { run.near = run.fr > 60 ? run.fr * .62 : clamp(run.fr * .5, 13, 17); C.w.R = run.near; C.w.ph = .44; const m = run.de < 30 ? .3 : 0; C.w.x = lerp(gz.x, ev.x, m); C.w.z = lerp(gz.z, ev.z, m); } $('#say').textContent = '돌이 대기를 가르고 내려와요.'; $('#clk').textContent = '떨어지는 중'; $('#rate').textContent = '실제 빠르기'; $('#b-real').setAttribute('aria-pressed', 'false'); haptic(12);
    if (audio.ctx) { const d = 3.1; audio.noise({ dur: d, gain: .26, freq: 260, slideTo: 2600, q: .8, attack: d * .93, send: .3 }); audio.noise({ dur: d, gain: .3, band: 'lowpass', freq: 90, slideTo: 420, attack: d * .9 }); audio.tone({ freq: 1900, slideTo: 620, type: 'triangle', dur: d, gain: .075, attack: d * .8, send: .5 }); audio.tone({ freq: 62, slideTo: 190, type: 'sawtooth', cutoff: 420, dur: d, gain: .13, attack: d * .9, send: .3 }); for (let i = 0; i < 26; i++) audio.noise({ at: audio.now + d * Math.sqrt(Math.random()), dur: .02 + Math.random() * .04, gain: .07, freq: 900 + Math.random() * 2600, q: 2, pan: Math.random() - .5 }); }
  }
  function flash() {
    run.lit = true; if (!reduced()) shake = 0; haptic(30); audio.tone({ freq: 5400, slideTo: 4300, dur: 2.6, gain: .016, attack: .01, send: .7 }); audio.tone({ freq: 3230, dur: 1.8, gain: .01, attack: .01, send: .9 }); audio.tone({ freq: 48, dur: 1.4, gain: .1, attack: .3 }); const s = $('#say'); s.textContent = `섬광이 먼저 보여요. 깃발이 선 곳까지 소리가 오려면 ${fmtT(run.tEar)}가 걸려요.`;
    IDS.forEach((id, i) => { if (/burn|clothes|fireball|crater/.test(id)) onT[i] = 1; });
  }
  const at = () => { const d = run.de * 1000, cr = res.crater; if (cr && d < cr.Dfr / 2) return '깃발이 선 곳은 분화구 안이에요.'; const p = run.zb ? Impact.overpressure(run.E, d, res.en.zb) : Impact.overpressure(run.E, d, 0); return p >= 273000 ? '철골 고층 건물도 버티기 어려운 세기예요.' : p >= 42600 ? '여러 층 건물이 무너지는 세기예요.' : p >= 26800 ? '목조 건물이 무너지는 세기예요.' : p >= 6900 ? '유리창이 깨지는 세기예요.' : '이 식으로는 유리창 기준(6.9 kPa)에 못 미치는 세기예요.'; };
  function boom() {
    run.heard = true; const p = Impact.overpressure(run.E, run.de * 1000, run.zb ? res.en.zb : 0), g = clamp(.2 + Math.log10(p / 200 + 1) * .24, .16, .85); if (!reduced()) { shake = Math.max(shake, clamp(g * 1.5, .16, 1.25)); run.slow = .75; } gust = 1; lean = p >= 26800 ? 1.25 : p >= 6900 ? .35 : 0; haptic([70, 40, 120]); const n0 = audio.now;
    { const q = $('#gust'); q.style.setProperty('--o', clamp(g * (reduced() ? .3 : .95), .08, .8).toFixed(2)); q.classList.remove('on'); void q.offsetWidth; q.classList.add('on'); }
    audio.noise({ dur: .07, gain: g, freq: 1900, q: .5, send: .5 }); audio.tone({ freq: 150, slideTo: 38, dur: .5, gain: g * .9, attack: .003, send: .4 }); audio.tone({ freq: 74, slideTo: 24, dur: 2.8, gain: g, attack: .006, send: .5 }); audio.noise({ dur: 1.8, gain: g * 1.05, band: 'lowpass', freq: 1700, slideTo: 60, q: .4, send: .9 }); audio.noise({ at: n0 + .08, dur: 5.6, gain: g * .55, band: 'lowpass', freq: 230, slideTo: 40, q: .5, send: .6 });
    [[.62, .42, -.7], [1.12, .3, .75], [1.75, .2, -.4], [2.6, .13, .5]].forEach(([t, k, pan]) => { audio.noise({ at: n0 + t, dur: .9, gain: g * k, band: 'lowpass', freq: 700, slideTo: 80, q: .5, send: .9, pan }); audio.tone({ freq: 66, slideTo: 32, at: n0 + t, dur: .7, gain: g * k * .8, send: .6, pan }); }); // 산에 부딪혀 돌아오는 메아리
    if (p >= 6900) for (let i = 0; i < 34; i++) { const t = n0 + .12 + Math.random() ** 1.6 * 1.9, pan = Math.random() * 1.6 - .8; audio.noise({ at: t, dur: .04 + Math.random() * .13, gain: .08, freq: 3200 + Math.random() * 5200, q: 7, send: .4, pan }); if (i % 2) audio.tone({ freq: 2300 + Math.random() * 3800, at: t, dur: .12 + Math.random() * .22, gain: .02, send: .5, pan }); }
    $('#say').textContent = `지금 깃발이 선 곳에 충격파가 닿았어요. ${at()}`;
  }
  const quakeFeel = () => { run.felt = true; const m = Impact.effMagnitude(res.M, run.de); if (m < 3.5) return; if (!reduced()) shake = Math.max(shake, clamp((m - 3) * .07, .05, .3)); audio.noise({ dur: 2.4, gain: clamp((m - 3) * .06, .04, .24), band: 'lowpass', freq: 70, q: 1.2, send: .3 }); if (!run.heard) $('#say').textContent = `소리보다 땅의 떨림이 먼저 닿았어요. 이 자리의 체감 규모는 ${ye(m.toFixed(1))}.`; };
  function finish() {
    if (!run) return; run.t = run.end; if (!C.user) { C.w.ph = run.ph; frameAll(); } IDS.forEach((id, i) => { onT[i] = ringR(id) > 0 ? 1 : 0; }); setMode('done'); const v = verdict(); $('#v-title').textContent = v.title; $('#v-text').textContent = v.text; const d = run.de; $('#v-ear').hidden = false;
    $('#v-ear').textContent = `${placeName(ear)}(충돌 지점에서 ${sig(d, 2)} km)의 깃발에는 빛이 곧바로, 소리는 약 ${fmtT(run.tEar)} 뒤에 닿아요. ${at()}`; layout();
  }
  $('#b-skip').onclick = () => { if (!run) return; if (run.t < 0) { run.t = 0; } if (!run.lit) flash(); if (!run.heard) boom(); run.t = run.end; finish(); };
  $('#b-real').onclick = (e) => { if (!run) return; run.real = !run.real; e.currentTarget.setAttribute('aria-pressed', String(run.real)); };

  /* ---------- 손 ---------- */
  const ray = new THREE.Raycaster(), P = new Map(), v2 = new THREE.Vector2(), tmp = new V3(), tmp2 = new V3(); let act = null;
  const aimRay = (x, y) => { v2.set(x / view.w * 2 - 1, 1 - y / view.h * 2); ray.setFromCamera(v2, cam); return ray.ray; };
  function ground(x, y) { const r = aimRay(x, y); if (r.direction.y > -.005) return null; let t0 = Math.max(0, (8 - r.origin.y) / r.direction.y), t1 = -r.origin.y / r.direction.y; const n = 160; let hit = t1; for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n); r.at(t, tmp); if (tmp.y <= D.surf(tmp.x, tmp.z)) { hit = t; break; } } r.at(hit, tmp); return tmp; }
  const scr = (p, o = {}) => { tmp2.copy(p).project(cam); o.x = (tmp2.x + 1) / 2 * view.w; o.y = (1 - tmp2.y) / 2 * view.h; o.ok = tmp2.z < 1; return o; };
  const what = (x, y, touch) => { if (mode === 'run') return 'orbit'; const m = touch ? 40 : 26, a = scr(W.rock.position); if (W.rock.visible && Math.hypot(a.x - x, a.y - y) < Math.max(m, rockPx() + 8)) return 'rock'; const b = scr(tmp.copy(W.flag.position).add(new V3(0, 2 * k, 0)), {}); if (Math.hypot(b.x - x, b.y - y) < m) return 'flag'; return 'orbit'; };
  const rockPx = () => { const r = W.rock.scale.x; return r / (W.rock.position.distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360)) * view.h / 2; };
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); audio.ensure(); P.set(e.pointerId, [e.offsetX, e.offsetY]); if (P.size === 2) { const [a, b] = [...P.values()]; act = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), R: C.w.R, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return; } act = { k: e.button === 2 ? 'pan' : what(e.offsetX, e.offsetY, e.pointerType === 'touch'), x: e.offsetX, y: e.offsetY, lx: e.offsetX, ly: e.offsetY, moved: 0 }; cv.classList.add('hold'); if (act.k === 'rock' || act.k === 'flag') tick(); };
  const pan = (dx, dy) => { const u = C.d * Math.tan(cam.fov * Math.PI / 360) * 2 / view.h, c = Math.cos(C.th), s = Math.sin(C.th), py = dy / Math.sin(C.ph); C.w.x -= (dx * c + py * s) * u; C.w.z -= (py * c - dx * s) * u; C.w.x = clamp(C.w.x, -1700, 1900); C.w.z = clamp(C.w.z, -1700, 1900); C.user = 1; };
  cv.onpointermove = (e) => {
    if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse') cv.classList.toggle('pick', what(e.offsetX, e.offsetY) !== 'orbit'); return; } P.set(e.pointerId, [e.offsetX, e.offsetY]); if (!act) return;
    if (act.k === 'pinch') { if (P.size < 2) return; const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; setR(act.R * act.d / Math.max(20, d)); pan(mx - act.mx, my - act.my); act.mx = mx; act.my = my; return; }
    const dx = e.offsetX - act.lx, dy = e.offsetY - act.ly; act.lx = e.offsetX; act.ly = e.offsetY; act.moved += Math.abs(dx) + Math.abs(dy); if (act.moved < 7) return;
    if (act.k === 'orbit') { C.w.th -= dx * .006; C.w.ph = clamp(C.w.ph + dy * .005, .24, 1.35); C.user = 1; turn += Math.abs(dx) + Math.abs(dy); if (turn > 17) { turn = 0; audio.noise({ dur: .018, gain: .11, freq: 1050 + Math.random() * 300, q: 2.4 }); audio.tone({ freq: 175, slideTo: 120, dur: .035, gain: .09 }); } } else if (act.k === 'pan') pan(dx, dy);
    else if (act.k === 'flag') { const g = ground(e.offsetX, e.offsetY); if (g) { const p = D.toLL(g.x, g.z); ear.lat = clamp(p.lat, 20, 52); ear.lon = clamp(p.lon, 105, 150); place(); turn += Math.abs(dx) + Math.abs(dy); if (turn > 15) { turn = 0; audio.noise({ dur: .03, gain: .1, freq: 1700 + Math.random() * 700, q: 1.6 }); audio.tone({ freq: 300 + Math.random() * 60, slideTo: 210, type: 'triangle', dur: .05, gain: .09 }); } if (mode === 'done') setMode('set'); dirty = 2; } }
    else if (act.k === 'rock') { const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(tmp.set(AZ.z, 0, -AZ.x), gz), q = aimRay(e.offsetX, e.offsetY).intersectPlane(pl, tmp2); if (q) { const hz = (q.x - gz.x) * AZ.x + (q.z - gz.z) * AZ.z, a = clamp(Math.round(Math.atan2(q.y - gz.y, hz) * 180 / Math.PI), 5, 90); if (a !== state.angle) { state.angle = a; state.preset = null; tick(); update(); } } }
  };
  const up = (e) => { if (!P.delete(e.pointerId)) return; cv.classList.remove('hold'); if (act?.k === 'pinch') { if (P.size === 0) act = null; return; } const a = act; act = null; if (e.type !== 'pointerup' || !a || a.moved >= 7 || e.button === 2 || mode === 'run') return; const g = ground(e.offsetX, e.offsetY); if (g) moveGZ(D.toLL(g.x, g.z)); };
  cv.onpointerup = up; cv.onpointercancel = up; cv.oncontextmenu = (e) => e.preventDefault();
  function moveGZ(p) { state.gz = { lat: clamp(p.lat, 20, 52), lon: clamp(p.lon, 105, 150) }; drop = 1; $('#hint').textContent = `떨어지는 곳: ${placeName(state.gz)}`; audio.tone({ freq: 210, slideTo: 120, dur: .09, gain: .2, type: 'triangle' }); audio.noise({ dur: .03, gain: .12, freq: 2400 }); haptic(8); const keep = { ...C.w }, u = C.user; update(); if (u && largest() < 60) Object.assign(C.w, keep); }
  let drop = 1; const zoom = (f) => { setR(C.w.R * f); C.user = 1; };
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0014)); }, { passive: false }); $('#z-in').onclick = () => zoom(.72); $('#z-out').onclick = () => zoom(1.4);
  $('#z-fit').onclick = () => { C.w.th = .2; C.w.ph = .76; C.user = 0; frameAll(); };
  cv.onkeydown = (e) => { const s = C.w.R / 14, m = { ArrowUp: [s, 0], ArrowDown: [-s, 0], ArrowLeft: [0, -s], ArrowRight: [0, s] }[e.key]; if (m && mode !== 'run') { e.preventDefault(); moveGZ({ lat: state.gz.lat + m[0] / KM_LAT, lon: state.gz.lon + m[1] / kmLon(state.gz.lat) }); } else if (e.key === '+' || e.key === '=') zoom(.8); else if (e.key === '-') zoom(1.25); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch(); } };

  /* ---------- 이름표 ---------- */
  function names() {
    const w = view.w, h = view.h; nx.clearRect(0, 0, w, h); const box = [], phone = w < 700, o = {}, x1 = free.x + free.w, y1 = free.y + free.h; const hit = (b) => box.some((q) => b[0] < q[0] + q[2] && b[0] + b[2] > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1]);
    const tagAt = (t, x, y, { bg, fg = '#2a1f16', size = 13, bold = 600, force = false, pad = 6 } = {}) => { nx.font = `${bold} ${size}px "Noto Sans KR", sans-serif`; const tw = nx.measureText(t).width; if (force) x = clamp(x, 6 + pad, x1 - tw - pad - 6); const b = [x - pad, y - size * .82, tw + pad * 2, size * 1.64]; if (!force && (hit(b) || b[0] < 4 || b[0] + b[2] > x1 - 2 || b[1] < free.y * .9 || b[1] + b[3] > y1)) return false; box.push([b[0] - 3, b[1] - 2, b[2] + 6, b[3] + 4]); if (bg) { nx.fillStyle = bg; nx.beginPath(); nx.roundRect(...b, 4); nx.fill(); nx.fillStyle = fg; } else { nx.lineWidth = 3.4; nx.lineJoin = 'round'; nx.strokeStyle = 'rgba(247,238,220,.92)'; nx.strokeText(t, x, y); nx.fillStyle = fg; } nx.fillText(t, x, y); return true; };
    nx.textBaseline = 'middle'; const head = $('header').getBoundingClientRect(); box.push([head.left, head.top, head.width, head.height]); if (phone) { const b = $('.tools').getBoundingClientRect(); box.push([0, 0, w, b.bottom]); } if (w > h && h < 520) box.push([0, h - 70, 360, 70]); else if (w > h) box.push([0, h - 64, 370, 64]);
    // 핀·깃발·돌
    if (mode !== 'run' && !(phone && mode === 'set')) { scr(tmp.copy(W.flag.position).add(new V3(.2 * k, 2.8 * k, 0)), o); if (o.ok) tagAt(phone ? '듣는 자리' : `듣는 자리 · ${sig(Math.hypot(ev.x - gz.x, ev.z - gz.z), 2)} km`, o.x + 12, o.y - 10, { bg: 'rgba(36,85,150,.95)', fg: '#fff' }); }
    if (mode === 'set') { scr(W.rock.position, o); if (o.ok) { const px = rockPx(); tagAt(`${fmtLen(state.L0)} ${matName(state.rho)}`, o.x + px + 10, o.y - 6, { bg: 'rgba(42,31,22,.92)', fg: '#fbf0dc' }); } if (res.en.airburst && burst.y < W.rock.position.y) { tmp.copy(gz).addScaledVector(dirV, (burst.y - gz.y) / dirV.y); scr(tmp, o); nx.fillStyle = '#e2512a'; nx.beginPath(); nx.arc(o.x, o.y, 4.5, 0, 7); nx.fill(); nx.lineWidth = 1.5; nx.strokeStyle = '#fff3df'; nx.stroke(); tagAt(`${sig(res.en.zb / 1000, 2)} km 상공에서 터짐`, o.x + 13, o.y, { bg: 'rgba(168,50,28,.95)', fg: '#fff6ea' }); } }
    else if (run && run.t >= 0 && run.t < run.end) { scr(tmp.copy(W.flag.position).add(new V3(.2 * k, 2.8 * k, 0)), o); if (o.ok) tagAt(run.heard ? '소리가 닿음' : `소리 도착까지 ${fmtT(Math.max(0, run.tEar - run.t))}`, o.x + 12, o.y - 10, { bg: run.heard ? 'rgba(200,55,31,.96)' : 'rgba(42,31,22,.92)', fg: '#fff', force: true, size: 16, bold: 700 }); }
    // 피해 고리
    const list = IDS.map((id, i) => ({ id, i, r: U.uR.value[i] })).filter((q) => q.r > 0 && U.uOn.value[q.i] > .5).sort((a, b) => b.r - a.r), base = C.th; let last = 0, n = 0;
    for (const q of list) { if (phone && n >= (mode === 'set' ? 2 : 4)) break; if (last && q.r > last * .9) continue; let done = false; for (const off of [.55, .1, 1.0, -.4, 1.5, -.9, 2.2, -1.6, 2.9]) { const a = Math.PI / 2 - base - off + .3, x = gz.x + Math.cos(a) * q.r, z = gz.z + Math.sin(a) * q.r; tmp.set(x, D.surf(x, z), z); scr(tmp, o); if (!o.ok || o.x < 4 || o.y > y1) continue; if (tagAt(`${TAG[q.id]} ${fmtLen(q.r * 1000)}`, o.x + 5, o.y, { bg: INK[q.id], fg: '#fff' })) { done = true; break; } } if (done) { last = q.r; n++; } }
    // 지명
    const kmV = C.R * 2, tier = kmV < 75 ? 1 : kmV < 210 ? 2 : kmV < 900 ? 3 : 4;
    for (const p of [...PLACES].sort((a, b) => (tier < 3 ? 0 : b.tier - a.tier))) { if (p.tier < tier && !(tier === 4 && p.tier === 3 && ['부산', '평양', '제주', '대전', '서울시청'].includes(p.name))) continue; const [x, z] = D.toXZ(p.lat, p.lon); if (U.uHole.value > 0 && Math.hypot(x - gz.x, z - gz.z) < U.uHole.value) continue; tmp.set(x, D.surf(x, z), z); scr(tmp, o); if (!o.ok || o.x < 0 || o.y < 0 || o.x > x1 || o.y > y1) continue; if (tagAt(p.name, o.x + 8, o.y - 1, { size: 12.5, bold: 600, pad: 2 })) { nx.fillStyle = '#2a1f16'; nx.beginPath(); nx.arc(o.x, o.y, 2.8, 0, 7); nx.fill(); nx.lineWidth = 1.4; nx.strokeStyle = 'rgba(247,238,220,.95)'; nx.stroke(); } }
  }

  /* ---------- 매 프레임 ---------- */
  C.R = 24; const look = new V3();
  function frame(_, dt, time) {
    fit(); if (!view.w) return; const calm = reduced();
    if (run && mode === 'run') {
      const was = run.t, sp = (run.t < 0 ? 1 : run.real ? 1 : run.N) * (run.slow > 0 && !run.real ? .1 : 1); if (run.slow > 0) run.slow -= dt; run.t += dt * sp; run.w += dt; if (was < 0 && run.t > 0) run.t = Math.min(run.t, dt);
      if (run.t >= 0) { if (!run.lit) flash(); const dd = run.A.dist(run.t), gr = dd > run.zb ? Math.sqrt(dd * dd - run.zb * run.zb) : 0; U.uFront.value = gr; IDS.forEach((id, i) => { const r = U.uR.value[i]; if (r > 0 && (id === 'quake' ? run.t * 5 > r : gr > r)) onT[i] = 1; });
        if (res.M && !run.felt && run.t >= run.tQ) quakeFeel(); if (!run.heard && run.t >= run.tEar) boom(); $('#clk').textContent = `${fmtT(run.t)} 뒤`; $('#rate').textContent = run.real || run.N < 1.5 ? '실제 빠르기' : `실제보다 ${sig(run.N, 2)}배 빠르게`; if (!run.heard) { // 섬광과 소리 사이: 초읽기가 점점 빨라진다
          run.beat -= dt; if (run.beat <= 0) { const left = (run.tEar - run.t) / (run.real ? 1 : run.N), u = clamp(1 - left / 5); run.beat = clamp(left * .2, .11, .75); audio.tone({ freq: 620 + 420 * u, type: 'triangle', dur: .05, gain: .1 + .1 * u, send: .25 }); audio.noise({ dur: .02, gain: .1, freq: 2300, q: 3 }); audio.tone({ freq: 66, slideTo: 44, dur: .14, gain: .12 + .16 * u }); } }
        if (!C.user && !calm) { C.w.R = clamp(gr * 1.12, run.near, run.fr); C.w.ph = lerp(.44, run.ph, clamp((C.w.R - run.near) / Math.max(1, run.fr - run.near)) * .8); C.w.th += dt * .035; }
        if (run.t >= run.end) finish(); }
      else if (!calm) { const q = 1 - Math.min(1, -run.t / 3.1); shake = Math.max(shake, q ** 3 * .22); }
    } else if (run && mode === 'done') { run.w += dt; U.uFront.value = Math.min(U.uFront.value + dt * U.uFront.value * .5 + dt, 9000); }
    const live = run && mode !== 'set';
    if (mode === 'set' && !calm && !C.user && !act) C.w.th += Math.sin(time * .16) * dt * .02;
    if (mode === 'set') { onT.fill(1); down = damp(down, 0, 4, dt); if (down < .004) { down = 0; if (run) { run = null; dirty = 2; } } }
    IDS.forEach((_, i) => { U.uOn.value[i] = damp(U.uOn.value[i], onT[i], onT[i] ? 9 : 30, dt); }); U.uDown.value = down;
    const f = live && run.t >= 0 && run.t < run.end ? 1 : 0; U.uFade.value = damp(U.uFade.value, f, f ? 20 : 1.6, dt);
    U.uFall.value.set(ringR('p42') / 1000, ringR('p273') / 1000, ringR('trees') / 1000);
    // 시점
    const e = calm ? 30 : 2.6; for (const q of ['th', 'ph']) C[q] = damp(C[q], C.w[q], calm ? 30 : 9, dt); C.R = Math.exp(damp(Math.log(C.R), Math.log(C.w.R), e, dt)); C.x = damp(C.x, C.w.x, e, dt); C.z = damp(C.z, C.w.z, e, dt);
    const tan = Math.tan(cam.fov * Math.PI / 360), fw = free.w / view.w * cam.aspect, fh = free.h / view.h, el = C.ph; const narrow = view.w < 700; C.d = Math.max(C.R * (narrow ? 1.0 : 1.1) / (tan * fw), C.R * (Math.sin(el) * .95 + .24) / (tan * fh)); k = Math.max(1, C.R / 24);
    const far = clamp((C.R - 24) / 30), ty = lerp(live && mode === 'run' ? 3.2 : 2.4, 1, far) * k; look.set(C.x, ty, C.z); cam.position.set(look.x + Math.sin(C.th) * Math.cos(el) * C.d, look.y + Math.sin(el) * C.d, look.z + Math.cos(C.th) * Math.cos(el) * C.d);
    shake = damp(shake, 0, 2.4, dt); if (shake > .003) { const s = shake * C.d * .012; cam.position.x += Math.sin(time * 61) * s; cam.position.y += Math.sin(time * 73 + 1) * s; }
    cam.near = C.d * .05; cam.far = C.d * 14; cam.lookAt(look); cam.setViewOffset(view.w, view.h, view.w / 2 - (free.x + free.w / 2), view.h / 2 - (free.y + free.h / 2), view.w, view.h); cam.updateMatrixWorld();
    const sk = Math.max(1, C.R / 26); sheetK = calm ? sk : damp(sheetK, sk, 6, dt); const off = clamp((Math.hypot(C.x, C.z) - 30) / 30) * (sheetK < 3 ? 1 : 1); U.uSheet.value.set(C.x * off, C.z * off, D.SHEET * sheetK); W.props.scale.setScalar(sheetK); W.props.position.set(C.x * off, 0, C.z * off); W.land.position.y = .004 * k; W.coast.position.y = W.rline.position.y = .02 * k;
    // 돌·핀·깃발
    const big = k, L = 15.5 * big, set = mode === 'set'; drop = damp(drop, 0, 9, dt); W.pin.position.set(gz.x, gz.y + drop * 5 * big, gz.z); W.pin.scale.setScalar(big * 1.3); W.pin.visible = !live || (mode === 'done' && !res.crater); W.flag.position.copy(ev); W.flag.scale.setScalar(big * 1.35); { if (mode === 'set') lean = 0; gust = damp(gust, 0, 1.1, dt); tilt = damp(tilt, lean + gust * 1.05, gust > .5 ? 14 : 5, dt); const a = Math.atan2(ev.z - gz.z, ev.x - gz.x), w = calm ? 0 : gust * .16 * Math.sin(time * 31); W.flag.quaternion.setFromAxisAngle(tmp2.set(Math.sin(a), 0, -Math.cos(a)), tilt + w); W.flag.children[1].rotation.y = calm ? 0 : .35 * Math.sin(time * 2.1) + gust * .8 * Math.sin(time * 38); W.flag.children[1].scale.setScalar(mode === 'run' ? 1.35 : 1); }
    W.rock.visible = W.lead.visible = set; if (set) { const s = (.62 + .52 * Math.log10(Math.max(1, state.L0))) * big; W.rock.scale.setScalar(s); W.rock.position.copy(gz).addScaledVector(dirV, L + (calm ? 0 : Math.sin(time * 1.3) * .12 * big)); if (!calm) W.rock.rotation.set(time * .21, time * .33, 0); W.lead.position.copy(gz).addScaledVector(dirV, L / 2); W.lead.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), dirV); W.lead.scale.set(.045 * big, L, .045 * big); }
    // 떨어지는 불덩이
    const fl = W.fire.material.uniforms, sm = W.smokeT.material.uniforms; let gl = 0, gs = 1, head = burst;
    W.fire.visible = W.smokeT.visible = !!live; let li = 0;
    if (live) {
      const B = run.big, rem = Math.max(0, -run.t) * state.v, len = Math.min(2.6 * state.v, 90 * k); tmp.copy(burst).addScaledVector(dirV, rem * k); const h2 = tmp.clone(); if (run.t < 0) { head = h2; gl = .9; gs = (3 + 5 * B) * k * .6; li = 260 * B * k * k; } fl.uB.value.copy(h2); fl.uA.value.copy(h2).addScaledVector(dirV, (9 + 12 * B) * k); fl.uWd.value = (.35 + .6 * B) * k; fl.uO.value = run.t < 0 ? 1 : damp(fl.uO.value, 0, 5, dt);
      sm.uB.value.copy(h2); sm.uA.value.copy(burst).addScaledVector(dirV, len * k); sm.uWd.value = (.4 + .75 * B) * k * (1 + run.w * .05); sm.uT.value = run.w; sm.uO.value = run.t < 0 ? .55 : Math.max(0, .75 * (1 - Math.max(0, run.w - 5) / 16));
      const a = run.lit ? run.w - (run.w0 ??= run.w) : -1; // 폭발 뒤 화면 시간
      if (a >= 0) { const fa = Math.exp(-a * (calm ? 1.2 : 1.7)), up = a < .07 ? a / .07 : 1; gl = up * (fa * (calm ? .55 : 1) + .14 * Math.exp(-a * .5)); gs = (9 + 22 * B) * k * (.55 + .55 * Math.min(1, a * 3)) * (.55 + .45 * fa); li = up * (fa * 2600 * (calm ? .35 : 1) + 380 * Math.exp(-a * .55)) * (B + .1) * k * k; head = burst;
        const pu = W.puff.material.uniforms, hit = !run.zb; W.puff.visible = B > .2 && a < 26; pu.uAt.value.copy(burst); pu.uMode.value = hit ? 1 : 0; pu.uS.value = (hit ? 2.6 + 4.2 * B : 1.6 + 3.4 * B) * k * (1 + a * .02); pu.uK.value = calm ? 3 : a * .55; pu.uO.value = Math.min(1, a * 5) * clamp(1 - (a - 9) / 15); pu.uHeat.value = 1.5 * Math.exp(-a * .75); pu.uTime.value = a; if (!hit) pu.uAt.value.y += a * .05;
        const D3 = run.A.dist(run.t); W.shell.visible = mode === 'run' && D3 < C.R * 3; W.shell.position.copy(burst); W.shell.scale.setScalar(Math.max(.01, D3)); W.shell.material.uniforms.uO.value = .85 * Math.exp(-a * .22);
        if (res.crater) hole = calm ? 1 : 1 - Math.pow(1 - clamp(a / 1.1), 3); }
      { const wu = W.wall.material.uniforms, fr = U.uFront.value; W.wall.visible = a >= 0 && U.uFade.value > .02 && fr > .2; wu.uO.value = U.uFade.value * clamp(fr / 2) * (calm ? .5 : .95); wu.uS.value = (.95 + .7 * B) * k * Math.min(1.5, .55 + fr / Math.max(12, C.R) * .9); wu.uPx.value = view.h * view.dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); wu.uTime.value = run.w; const cr = res.crater; W.eject(cr && !calm ? a : -1, gz.x, gz.y, gz.z, cr ? clamp(cr.Dfr / 1000 * 3.2, 4.2 * k, 9 * k) : 0, k); }
    } else { W.puff.visible = W.shell.visible = W.wall.visible = false; W.eject(-1); hole = damp(hole, 0, 6, dt); if (hole < .01) hole = 0; }
    if (run?.lit || hole) { const cr = res.crater; if (cr && (live || hole)) W.setCrater(gz.x, gz.z, cr.Dfr / 2000, cr.dfr / cr.Dfr, cr.complex, hole); else W.setCrater(0, 0, 0); } else W.setCrater(0, 0, 0);
    W.glow.visible = gl > .004; W.glow.position.copy(head); W.glow.scale.setScalar(gs); W.glow.material.opacity = gl; W.flashL.position.copy(head); W.flashL.position.y = Math.max(head.y, gz.y + 2.4 * k); W.flashL.intensity = li;
    room = damp(room, mode === 'run' ? .42 : 1, mode === 'run' ? 3 : 1.4, dt); U.uRoom.value = room; W.lamp.intensity = 4.1 * room; W.hemi.intensity = .75 * room; W.S.environmentIntensity = .34 * room;
    if (live && run.w < 40 || down > 0 || drop > .01 || act?.k === 'flag' || dirty > 0 || time < 2) { R.shadowMap.needsUpdate = true; dirty--; }
    if (ready) R.render(W.S, cam); names();
  }
  addEventListener('resize', () => setTimeout(layout, 60)); document.fonts?.ready.then(() => { layout(); dirty = 2; });
  let ready = false; const go = () => { ready = true; }; R.compileAsync(W.S, cam).then(go, go); setTimeout(go, 3000); // 재질 준비를 뒤에서 하는 동안에도 화면이 반응한다
  const L = loop({ render: frame });
  window.__lab = { state, get res() { return res; }, get mode() { return mode; }, get run() { return run; }, C, U, W, cam, ear, scr: (x, z) => scr(new V3(x, D.surf(x, z), z), {}), rock: () => scr(W.rock.position, {}), toXZ: D.toXZ, arrival, loop: L };
  return { changed, launch: launchIt, mode() { layout(); } };
}
showBest();
