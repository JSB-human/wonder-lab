import * as THREE from '../lib/three.js';
import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic } from '../lib/kit.js';
import { START, POP, BUDGET_2026, BUDGET_2027, GDP_2025, MIN_WAGE_MONTH, SOURCES, ART, CATS, ITEMS, CHEAPEST, byId, nf, fmtKr, fmtCount, obj, fmtDays, fmtYears, getRank } from './data.js';
import { build, NP, PV } from './scene.js';

const qty = Object.fromEntries(ITEMS.map((i) => [i.id, 0])), order = [], marks = new Set(); let mult = 1, W3 = null;
const totals = () => { let spent = 0, count = 0; for (const i of ITEMS) { spent += qty[i.id] * i.price; count += qty[i.id]; } return { spent, count, left: START - spent }; };
const toast = (m) => window.WonderLab?.toast?.(m, 3200);

/* ---------- 돈의 부피와 무게 ---------- */
const tons = (won) => won / 5e8 * .01, dec = (n, d = 1) => n.toLocaleString('ko-KR', { maximumFractionDigits: d });
function heft(won) {
  const n = won / 5e4, p = won / PV;
  if (n < 1) return '5만 원권 한 장도 안 돼요'; if (n < 100) return `5만 원권 ${Math.ceil(n)}장`; if (n < 1e5) return `5만 원권 묶음 ${nf(Math.ceil(n / 100))}다발`;
  if (p < 1) return `팔레트 하나의 ${dec(p * 100)}%, 약 ${tons(won) < 1 ? nf(tons(won) * 1000) + 'kg' : dec(tons(won)) + '톤'}`;
  const t = tons(won); return `팔레트 ${dec(p, p < 20 ? 1 : 0)}개, 약 ${nf(t)}톤 (25톤 트럭 ${nf(Math.ceil(t / 25 - 1e-6))}대)`;
}
const leftLine = (left) => { const p = left / PV; return left < CHEAPEST ? '창고가 비었어요' : `창고에는 ${p >= 999.995 ? '거의 1,000개가 그대로' : p >= 1 ? `팔레트 ${dec(Math.floor(p * 100) / 100, 2)}개가` : `${fmtKr(left, 2)}이`} 남았어요`; };
const FACTS = [['100조 원은 팔레트 1,000개', '물건을 누르면 그만큼 트럭에 실려 나갑니다. 꾹 누르면 계속 사요.'], [`국민 한 사람당 ${nf(Math.floor(START / POP / 1e4))}만 원`, `주민등록인구 ${nf(POP)}명에게 똑같이 나누면`], [`나라 살림 ${(START / (BUDGET_2026 / 365)).toFixed(0)}일치`, `2026년 정부 예산 727.9조 원의 ${(START / BUDGET_2026 * 100).toFixed(1)}%`], [`한국 경제가 ${(START / (GDP_2025 / 365)).toFixed(1)}일 버는 돈`, '2025년 명목 GDP를 하루 평균으로 나누면'], [`최저임금으로 ${fmtYears(START / MIN_WAGE_MONTH / 12)}`, '2026년 월급을 한 푼도 안 쓰고 모았을 때']];
const cap = (a, b) => { $('#cap-a').textContent = a; $('#cap-b').textContent = b; }; let fact = 0, factT = 0, last = { id: '', n: 0, t: -9e9 };
cap(...FACTS[0]);

/* ---------- 물건 ---------- */
$('#goods').innerHTML = ITEMS.map((i) => `<div class="item" data-id="${i.id}" data-cat="${i.cat}"><button class="buy" type="button" aria-label="${i.name} 사기, ${fmtKr(i.price, 4)}">${ART[i.art].replace('<svg ', '<svg aria-hidden="true" ')}<span style="font:inherit;color:inherit"><b>${i.name}</b><span>${fmtKr(i.price, 2)}</span></span></button><div class="qty"><button type="button" data-a="dec" aria-label="${i.name} 빼기" disabled>−</button><input type="text" inputmode="numeric" autocomplete="off" value="0" aria-label="${i.name} 개수"><button type="button" data-a="max" aria-label="${i.name} 살 수 있는 만큼 사기">최대</button></div></div>`).join('');
const refs = Object.fromEntries($$('.item').map((el) => [el.dataset.id, { el, buy: $('.buy', el), dec: $('[data-a=dec]', el), max: $('[data-a=max]', el), inp: $('input', el) }]));
function cash(won, up) { // 소리: 크기에 따라 종이, 묶음, 팔레트
  if (!audio.ensure()) return; const p = won / PV, n = clamp(Math.round(2 + Math.log10(won / 1000 + 1) * 1.6), 2, 14);
  for (let i = 0; i < n; i++) audio.noise({ at: audio.now + i * .026, dur: .024, gain: .075, freq: 2600 + Math.random() * 1500, q: 1.6 });
  audio.tone({ freq: up ? 1318 : 660, type: 'triangle', at: audio.now + n * .026, dur: .22, gain: .06, send: .15 }); if (up) audio.tone({ freq: 1976, type: 'sine', at: audio.now + n * .026 + .05, dur: .3, gain: .035, send: .2 });
  if (p >= .9) { const k = Math.min(9, Math.ceil(p ** .5)); for (let i = 0; i < k; i++) { audio.tone({ freq: 92 - i * 2, slideTo: 44, at: audio.now + .1 + i * .13, dur: .24, gain: .2, send: .35 }); audio.noise({ at: audio.now + .1 + i * .13, dur: .34, gain: .07, band: 'lowpass', freq: 700, slideTo: 160, send: .4 }); } }
}
function setQty(id, next, say = true) {
  const item = byId[id], { left } = totals(), v = clamp(Math.floor(next), 0, qty[id] + Math.floor(left / item.price)), prev = qty[id]; if (v === prev) return 0;
  qty[id] = v; if (v > 0 && !order.includes(id)) order.push(id); const d = v - prev, won = Math.abs(d) * item.price, up = d > 0; cash(won, up); haptic(won > PV ? 25 : 8);
  const now = performance.now(); if (last.id !== id || now - last.t > 1400 || Math.sign(last.n) !== Math.sign(d)) last = { id, n: 0, t: 0 }; last.n += d; last.t = now; const n = Math.abs(last.n), all = n * item.price;
  render(); W3?.spend(won, up); const l = totals().left; cap(`${item.name} ${n > 1 || !up ? fmtCount(n) + item.unit + ' ' : ''}${up ? '−' : '환불 +'}${fmtKr(all, 2)}`, `${heft(all)}. ${leftLine(l)}.`); factT = 0;
  if (say) $('#sr').textContent = `${item.name} ${nf(v)}${item.unit}. 남은 돈 ${fmtKr(l)}`; return d;
}
for (const id in refs) {
  const q = refs[id], item = byId[id]; let hold = 0, rep = false, n = 0; const stop = () => { clearTimeout(hold); hold = 0; };
  const go = () => { const d = setQty(id, qty[id] + mult); if (d > 0 && d < mult && totals().left >= CHEAPEST) toast(`돈이 모자라 ${fmtCount(d)}${item.unit}만 담았어요.`); return d; };
  q.buy.addEventListener('pointerdown', () => { rep = false; n = 0; stop(); const again = () => { rep = true; n++; if (go()) hold = setTimeout(again, Math.max(70, 260 - n * 22)); }; hold = setTimeout(again, 420); });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) q.buy.addEventListener(e, stop); q.buy.addEventListener('contextmenu', (e) => e.preventDefault());
  q.buy.onclick = () => { stop(); if (rep) { rep = false; return; } go(); };
  q.dec.onclick = () => setQty(id, qty[id] - mult); q.max.onclick = () => { const d = setQty(id, Number.MAX_SAFE_INTEGER); if (d > 0 && totals().left >= CHEAPEST) toast(`${item.name} ${obj(`${fmtCount(d)}${item.unit}`)} 한 번에 담았어요.`); };
  q.inp.oninput = () => { const g = q.inp.value.replace(/[^\d]/g, ''), want = g ? Number(g.slice(0, 15)) : 0; setQty(id, want, false); if (qty[id] < want) q.inp.value = nf(qty[id]); }; q.inp.onblur = () => { q.inp.value = nf(qty[id]); }; q.inp.onfocus = () => requestAnimationFrame(() => q.inp.select());
  q.inp.onkeydown = (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setQty(id, qty[id] + (e.key === 'ArrowUp' ? mult : -mult)); q.inp.value = nf(qty[id]); } if (e.key === 'Enter') q.inp.blur(); };
}
const press = (box, b) => { for (const x of $$('button', box)) x.setAttribute('aria-pressed', String(x === b)); };
$('#cats').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; press($('#cats'), b); for (const id in refs) refs[id].el.hidden = b.dataset.cat !== 'all' && byId[id].cat !== b.dataset.cat; $('#goods').scrollLeft = 0; };
$('#mults').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; press($('#mults'), b); mult = +b.dataset.m; };
$('#goods').addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('#goods').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

/* ---------- 영수증 ---------- */
function compare(spent, left) {
  if (!spent) return ['담는 순간, 그 돈이 나라 살림 몇 시간치인지 알려 드려요.'];
  const l = [`국민 한 사람당 <strong>${fmtKr(spent / POP, 2)}</strong>씩 나눠 줄 수 있는 돈`, `2026년 나라 예산으로 <strong>${fmtDays(spent / (BUDGET_2026 / 365))}</strong>치`, `최저임금 월급으로 모으면 <strong>${fmtYears(spent / MIN_WAGE_MONTH / 12)}</strong>`]; const k = Math.floor(left / byId.kimbap.price); if (k > 0) l.push(`남은 돈으로 김밥 <strong>${fmtCount(k)}줄</strong> 더 살 수 있어요`); return l;
}
let shown = START; const MILES = [[1e12, '1조 원 돌파! 그래도 아직 99%가 남았어요.'], [10e12, '10조 원 돌파. 2027년 서울시 1년 예산의 18% 정도예요.'], [50e12, '절반을 썼어요. 2026년 나라 예산으로 약 25일치예요.'], [90e12, '90조 원! 이제 진짜 끝이 보여요.']];
function render() {
  const { spent, count, left } = totals(), pct = spent / START * 100, rank = getRank(spent, left), pt = pct === 0 ? '0%' : pct < .01 ? '0.01% 미만' : `${dec(pct, 2)}%`;
  $('#fill').style.transform = `scaleX(${Math.min(1, spent / START)})`; $('#bar').setAttribute('aria-valuenow', pct.toFixed(2)); $('#bar').setAttribute('aria-valuetext', `${pt} 씀, 남은 돈 ${fmtKr(left)}`); $('#pct').textContent = `${pt} 씀`;
  $('#rank').textContent = rank; $('#s-count').textContent = `${nf(count)}개`; $('#s-spent').textContent = fmtKr(spent, 4); $('#s-left').textContent = fmtKr(left, 4); $('#cmp').innerHTML = compare(spent, left).map((x) => `<p>${x}</p>`).join('');
  for (const i of ITEMS) { const q = qty[i.id], r = refs[i.id], can = left >= i.price; r.el.classList.toggle('on', q > 0); r.buy.disabled = !can; r.dec.disabled = !q; r.max.disabled = !can; if (document.activeElement !== r.inp) r.inp.value = nf(q); }
  const box = $('#lines'), list = order.filter((id) => qty[id] > 0); if (!list.length) box.innerHTML = '<p>아직 담은 물건이 없어요.<br>100조 원은 생각보다 훨씬 큽니다.</p>';
  else { $('p', box)?.remove(); for (const el of $$('.ln', box)) if (!qty[el.dataset.id]) el.remove(); for (const id of list) { let el = $(`[data-id="${id}"]`, box); if (!el) { el = document.createElement('div'); el.className = 'ln new'; el.dataset.id = id; el.innerHTML = `<b>${byId[id].name}<small></small></b><span class="k-num"></span><button type="button" aria-label="${byId[id].name} 전부 빼기">×</button>`; $('button', el).onclick = () => setQty(id, 0); box.append(el); box.scrollTop = 9e9; } $('small', el).textContent = `${nf(qty[id])}${byId[id].unit}`; $('span', el).textContent = fmtKr(qty[id] * byId[id].price, 2); } }
  for (const [at, m] of MILES) { if (spent >= at && !marks.has(at)) { marks.add(at); if (left >= CHEAPEST) toast(m); } else if (spent < at) marks.delete(at); }
  if (spent > 0 && left < CHEAPEST && !marks.has('done')) { marks.add('done'); toast(left > 0 ? `100조 원을 다 썼어요! 지하철도 못 탈 ${nf(left)}원이 남았어요.` : '100조 원을 1원도 남김없이 다 썼어요!'); save(); if (audio.ctx) [523, 659, 784, 1047].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + .5 + i * .12, dur: .6, gain: .09, send: .5 })); } else if (left >= CHEAPEST) marks.delete('done');
}
function save() { const { spent, left } = totals(); if (spent > 0) window.WonderLab?.record({ spent, rank: getRank(spent, left) }, (b, c) => c.spent > b.spent); }
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
const msg = (t) => { $('#msg').textContent = t; };
$('#b-share').onclick = async () => { save(); const { spent, count, left } = totals(), ls = order.filter((id) => qty[id] > 0).map((id) => `- ${byId[id].name} ×${nf(qty[id])} (${fmtKr(qty[id] * byId[id].price, 2)})`); const text = ['[100조 원 탕진 영수증]', `등급: ${getRank(spent, left)}`, `쓴 돈: ${fmtKr(spent, 4)} (${nf(count)}개)`, `남은 돈: ${fmtKr(left, 4)}`, ...(ls.length ? ls : ['(아직 아무것도 안 샀어요)']), spent > 0 ? `→ 2026년 나라 예산으로 ${fmtDays(spent / (BUDGET_2026 / 365))}치` : ''].filter(Boolean).join('\n'); const r = await window.WonderLab?.share({ title: '100조 원 탕진기', text, url: new URL('./', location.href).href }); msg(r === 'copied' ? '영수증 내용과 링크를 복사했어요.' : r === 'shared' ? '공유했어요.' : ''); };
$('#b-reset').onclick = () => { const { spent } = totals(); if (!spent) return msg('환불할 물건이 없어요.'); save(); for (const i of ITEMS) qty[i.id] = 0; order.length = 0; cash(spent, false); render(); W3?.spend(spent, false); cap('전부 환불했어요', '다시 100조 원입니다.'); factT = 0; msg('전부 환불했어요. 다시 100조 원입니다.'); };
$('#b-png').onclick = async () => {
  try { await document.fonts?.ready; } catch { /* 기본 글꼴 */ } const { spent, count, left } = totals(), ls = order.filter((id) => qty[id] > 0), cm = spent > 0 ? compare(spent, left).map((l) => l.replace(/<\/?strong>/g, '')) : [], W = 540, H = 250 + Math.max(1, ls.length) * 30 + 90 + cm.length * 24 + 56, c = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * 2 }), x = c.getContext('2d'); x.scale(2, 2); const F = '"Noto Sans KR", sans-serif', B = '"Black Han Sans", sans-serif';
  x.fillStyle = '#fffef9'; x.fillRect(0, 0, W, H); x.fillStyle = '#1e4d43'; x.fillRect(0, 0, W, 112); x.textAlign = 'center'; x.fillStyle = '#f0cf7a'; x.font = `600 14px ${F}`; x.fillText('100조 원 탕진 영수증', W / 2, 32); x.fillStyle = '#fff'; x.font = `30px ${B}`; x.fillText(getRank(spent, left), W / 2, 72); x.fillStyle = '#c9dcd4'; x.font = `500 12px ${F}`; x.fillText('출처가 확인된 실제 가격 · 2026년 12월 기준', W / 2, 97);
  let y = 146; const row = (l, r, a = '#1d2926', b = '#1e4d43', f = `500 14px ${F}`) => { x.font = f; x.textAlign = 'left'; x.fillStyle = a; x.fillText(l, 28, y); x.textAlign = 'right'; x.fillStyle = b; x.fillText(r, W - 28, y); }; if (!ls.length) { x.textAlign = 'center'; x.fillStyle = '#51605a'; x.font = `500 14px ${F}`; x.fillText('아직 아무것도 안 샀어요.', W / 2, y); y += 30; } else for (const id of ls) { row(`${byId[id].name} ×${nf(qty[id])}`, fmtKr(qty[id] * byId[id].price, 2)); y += 30; }
  x.strokeStyle = '#b9b7a8'; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(24, y - 12); x.lineTo(W - 24, y - 12); x.stroke(); x.setLineDash([]); y += 18; row(`쓴 돈 (${nf(count)}개)`, fmtKr(spent, 3), '#1d2926', '#1e4d43', `700 16px ${F}`); y += 26; row('남은 돈', fmtKr(left, 3), '#51605a', '#51605a', `500 13px ${F}`); y += 34; x.textAlign = 'left'; x.fillStyle = '#7a5200'; x.font = `600 13px ${F}`; for (const l of cm) { x.fillText(`· ${l}`, 28, y); y += 24; } x.textAlign = 'center'; x.fillStyle = '#68756f'; x.font = `500 12px ${F}`; x.fillText('이상한 실험실 · 100조 원 탕진기', W / 2, H - 22); save();
  c.toBlob(async (blob) => { if (!blob) return msg('이미지를 만들지 못했어요.'); const name = '100조-탕진-영수증.png', file = new File([blob], name, { type: 'image/png' }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: '100조 원 탕진 영수증' }); return msg('영수증 이미지를 공유했어요.'); } catch (e) { if (e?.name === 'AbortError') return; } } const u = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { download: name, href: u }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); msg('영수증 이미지(PNG)를 저장했어요.'); }, 'image/png');
};
$('#b-rec').onclick = () => { $('#receipt').classList.add('open'); $('#b-close').focus(); }; const shut = () => { if ($('#receipt').classList.contains('open')) { $('#receipt').classList.remove('open'); $('#b-rec').focus(); } }; $('#b-close').onclick = shut; $('#receipt').onclick = (e) => { if (e.target.id === 'receipt') shut(); };
$('#b-src').onclick = () => { $('#sheet').hidden = false; $('#sheet').scrollTop = 0; $('#b-src-x').focus(); }; const shutS = () => { $('#sheet').hidden = true; $('#b-src').focus(); }; $('#b-src-x').onclick = shutS; addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#sheet').hidden) shutS(); else shut(); } }); audio.bindMute($('#b-mute'));
$('#scale').innerHTML = [[`국민 한 사람당`, `${nf(Math.floor(START / POP / 1e4))}만 원`, `주민등록인구 ${nf(POP)}명에게 똑같이 나누면`], ['나라 살림으로는', `${(START / (BUDGET_2026 / 365)).toFixed(0)}일`, `2026년 정부 예산 727.9조 원의 ${(START / BUDGET_2026 * 100).toFixed(1)}%. 2027년 예산(825조 원)으로는 ${(START / (BUDGET_2027 / 365)).toFixed(0)}일치`], ['한국 경제가 버는 데', `${(START / (GDP_2025 / 365)).toFixed(1)}일`, '2025년 명목 GDP 2,676.7조 원을 하루 평균으로 나누면'], ['최저임금 월급을 모으면', fmtYears(START / MIN_WAGE_MONTH / 12), `2026년 월 ${nf(MIN_WAGE_MONTH)}원을 한 푼도 안 쓰고 모았을 때`]].map(([a, b, c]) => `<li><span>${a}</span><b>${b}</b><small>${c}</small></li>`).join('');
$('#plist').innerHTML = ITEMS.map((i) => `<li><b class="k-num">${fmtKr(i.price, 4)}</b>${i.name}<small>${CATS[i.cat]} · ${i.note} · <a href="${SOURCES[i.src].url}" target="_blank" rel="noopener noreferrer">${SOURCES[i.src].title.split(' — ')[0].split(' (')[0]}</a></small></li>`).join('');
$('#srcs').innerHTML = Object.values(SOURCES).map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a><span>${s.detail}</span></li>`).join('');
render();

/* ---------- 3D 창고 ---------- */
let R = null; try { R = new THREE.WebGLRenderer({ canvas: $('#cv'), antialias: true, powerPreference: 'high-performance' }); } catch { /* 글자만 */ }
if (R) W3 = stage(); else { $('#nogl').hidden = false; $('#b-view').hidden = true; loop({ render: (_, dt) => ui(dt) }); }
window.__lab = { qty, totals, setQty, get w() { return W3; } };
function ui(dt) { const t = totals().left; shown = reduced() || Math.abs(t - shown) < 1 ? t : lerp(shown, t, 1 - Math.exp(-dt * 11)); $('#balance').textContent = `${nf(shown)}원`; factT += dt; if (factT > (totals().spent ? 9 : 6)) { factT = 0; fact = (fact + 1) % FACTS.length; cap(...FACTS[fact]); } }

function stage() {
  const cv = $('#cv'), small = matchMedia('(max-width: 760px), (pointer: coarse)').matches; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const B = build(R, small), cam = new THREE.PerspectiveCamera(42, 1, .1, 260), q = new THREE.Object3D(), V3 = THREE.Vector3;
  const f = new Float32Array(NP), goal = new Float32Array(NP), wait = new Float32Array(NP), hgt = new Float32Array(NP).fill(1), seed = Float32Array.from({ length: NP }, Math.random); let busy = true, gone = 0, part = 0, shadow = 5, flights = 0, trip = 0, tx = B.truck.position.x, load = 0;
  const VIEW = { eye: { th: -.26, ph: .23, d: 17.5, x: 2.4, y: 1.2, z: -4 }, top: { th: 0, ph: .52, d: 30, x: 0, y: 0, z: -17 } }, narrow = () => innerWidth < 761; if (narrow()) { Object.assign(VIEW.eye, { d: 16, x: -.1, th: -.2, ph: .2 }); Object.assign(VIEW.top, { d: 33 }); } const C = { ...VIEW.eye }, T = { ...VIEW.eye }; let mode = 'eye';
  $('#b-view').onclick = () => { mode = mode === 'eye' ? 'top' : 'eye'; Object.assign(T, VIEW[mode]); $('#b-view').textContent = mode === 'eye' ? '천장에서 보기' : '눈높이로 보기'; };
  function put(i) {
    const [x, z, ry] = B.home[i], u = f[i], e = u * u * (3 - 2 * u), up = Math.min(1, u * 3), a = clamp((u - .22) / .78), g = a * a * (3 - 2 * a), s = 1 - .62 * clamp((u - .8) / .2), y = (1 - (1 - up) ** 2) * (3.2 + seed[i] * 1.6) * (1 - g) + g * B.exit.y + Math.sin(g * Math.PI) * 1.3;
    q.position.set(lerp(x, B.exit.x + seed[i] * 6 - 3, g), y, lerp(z, B.exit.z, g)); q.rotation.set(Math.sin(e * 6.28) * .06, ry + g * 1.5, Math.sin(e * 9 + seed[i] * 6) * .05); const on = u < .999 ? s : 0; q.scale.set(on, on * Math.max(.0005, hgt[i]), on); q.updateMatrix(); B.money.setMatrixAt(i, q.matrix); q.scale.set(on, on, on); q.updateMatrix(); B.wood.setMatrixAt(i, q.matrix);
  }
  for (let i = 0; i < NP; i++) put(i);
  /* 낱장과 묶음 */
  const bits = { n: [], b: [] }; const fly = (kind, n, up) => { if (reduced()) return; const [x, z] = B.home[Math.min(NP - 1, Math.floor(gone))], y = .15 + 1.79 * (1 - part); for (let i = 0; i < n; i++) { if (bits[kind].length >= B.NF) bits[kind].shift(); bits[kind].push({ t: -i * Math.min(.05, .9 / n), up, x: x + (Math.random() - .5) * .8, y, z: z + (Math.random() - .5) * .8, r: Math.random() * 6.28, s: Math.random(), k: Math.random() * 2 - 1 }); } };
  const drawBits = (list, mesh, dt, note) => { let n = 0; for (const p of list) { p.t += dt / (note ? 1.7 : 1.15); if (p.t < 0 || p.t > 1) continue; const u = p.up ? p.t : 1 - p.t, g = u * u * (3 - 2 * u); q.position.set(lerp(p.x, B.exit.x + p.k * 2, g) + (note ? Math.sin(u * 13 + p.r) * .35 : 0), p.y + Math.sin(u * Math.PI) * (1.5 + p.s * 1.2) + (B.exit.y - p.y) * g, lerp(p.z, B.exit.z, g) + p.k * Math.sin(u * 3.14)); q.rotation.set(note ? Math.sin(u * 17 + p.r) * 1.2 : u * 5 * p.k, p.r + u * 4, note ? Math.cos(u * 14 + p.r) * .8 : p.k * u * 3); q.scale.setScalar(note ? 1.7 : 2); q.updateMatrix(); mesh.setMatrixAt(n++, q.matrix); } mesh.count = n; if (n) mesh.instanceMatrix.needsUpdate = true; while (list.length && list[0].t > 1) list.shift(); return n; };
  function spend(won, up) {
    const left = totals().left, g2 = left < CHEAPEST ? NP : (START - left) / PV, old = gone, a = Math.floor(old), b = Math.floor(g2); const n5 = won / 5e4; if (n5 < 100) fly('n', Math.max(1, Math.ceil(n5)), up); else if (won < PV) fly('b', Math.min(B.NF, Math.max(3, Math.ceil(Math.min(n5 / 100, 24 + n5 / 6e4)))), up); else fly('n', 24, up);
    gone = g2; part = g2 - b; const lo = Math.min(a, b), hi = Math.max(a, b), n = hi - lo, st = reduced() ? 0 : Math.min(.09, 2.4 / Math.max(1, n)); for (let i = lo; i < hi; i++) { goal[i] = i < b ? 1 : 0; wait[i] = (up ? i - lo : hi - 1 - i) * st; } if (n) { load = Math.max(load, n); } busy = true;
  }
  const P = new Map(); let pin = 0; cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); cv.classList.add('hold'); pin = 0; };
  cv.onpointermove = (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) T.d = clamp(T.d * pin / d, 4, 44); pin = d; return; } T.th -= dx * .005; T.ph = clamp(T.ph + dy * .004, .05, 1.2); }; const up = (e) => { P.delete(e.pointerId); pin = 0; if (!P.size) cv.classList.remove('hold'); }; cv.onpointerup = cv.onpointercancel = up;
  cv.addEventListener('wheel', (e) => { e.preventDefault(); T.d = clamp(T.d * Math.exp(clamp(e.deltaY, -120, 120) * .0013), 4, 44); }, { passive: false }); cv.onkeydown = (e) => { const m = { ArrowLeft: [-.1, 0, 0], ArrowRight: [.1, 0, 0], ArrowUp: [0, .06, 0], ArrowDown: [0, -.06, 0], '+': [0, 0, -1.5], '=': [0, 0, -1.5], '-': [0, 0, 1.5] }[e.key]; if (m) { e.preventDefault(); T.th += m[0]; T.ph = clamp(T.ph + m[1], .05, 1.2); T.d = clamp(T.d + m[2], 4, 44); } };
  const view = fitCanvas(cv, { adapt: true }); let seen = '';
  loop({ render(_, dt, time) {
    ui(dt); const s = `${view.w},${view.h},${view.dpr}`; if (s !== seen) { seen = s; R.setPixelRatio(view.dpr); R.setSize(view.w, view.h, false); }
    const calm = reduced(); if (busy) { flights = 0; const cur = Math.floor(gone); let moving = false; for (let i = 0; i < NP; i++) { const h = i === cur ? 1 - part : 1, dh = Math.abs(h - hgt[i]) > .0004, df = f[i] !== goal[i]; if (!dh && !df) continue; moving = true; if (dh) hgt[i] = calm ? h : i === cur || goal[i] === 0 ? damp(hgt[i], h, 9, dt) : hgt[i]; if (df) { flights++; if (wait[i] > 0) wait[i] -= dt; else f[i] = calm ? goal[i] : f[i] < goal[i] ? Math.min(1, f[i] + dt / 1.5) : Math.max(0, f[i] - dt / 1.5); if (Math.abs(h - hgt[i]) <= .0004 || f[i] === 1) hgt[i] = f[i] === 1 ? 1 : h; } else if (Math.abs(h - hgt[i]) <= .0004) hgt[i] = h; put(i); } B.money.instanceMatrix.needsUpdate = B.wood.instanceMatrix.needsUpdate = true; shadow = 2; if (!moving) { busy = false; if (load >= 1 && !calm) trip = .001; load = 0; } }
    const nb = drawBits(bits.n, B.notes, dt, true) + drawBits(bits.b, B.bun, dt, false); if (nb) shadow = 2;
    if (trip > 0) { trip += dt; const t = trip; const go2 = t < 1.6 ? (t / 1.6) ** 2 * 34 : t < 3.4 ? -34 * (1 - (t - 1.6) / 1.8) ** 2 : 0; B.truck.position.x = tx + go2; shadow = 2; if (t > 3.4) { trip = 0; } } B.truck.position.y = flights ? Math.sin(time * 21) * .02 : 0;
    B.man.userData.arms[1].rotation.x = calm ? 0 : flights || nb ? -2.3 + Math.sin(time * 7) * .35 : damp(B.man.userData.arms[1].rotation.x, 0, 5, dt); if (!calm) B.man.rotation.y = .5 + Math.sin(time * .5) * .25;
    for (const k of ['th', 'ph', 'd', 'x', 'y', 'z']) C[k] = calm ? T[k] : damp(C[k], T[k], 5, dt); const ce = Math.cos(C.ph); cam.position.set(clamp(C.x + Math.sin(C.th) * ce * C.d, -B.X + .6, B.X - .6), clamp(C.y + Math.sin(C.ph) * C.d, .5, B.HH - 1.8), clamp(C.z + Math.cos(C.th) * ce * C.d, B.ZB + 1, B.ZF - .6)); cam.lookAt(C.x, C.y, C.z); cam.aspect = view.w / view.h; cam.fov = view.w < view.h ? 58 : 42;
    const side = innerWidth > 1080 ? 340 : 0, bot = $('.shelf').offsetHeight + 60, top = narrow() ? 190 : innerHeight < 521 ? 0 : 60; cam.setViewOffset(view.w, view.h, side / 2, (bot - top) / 2, view.w, view.h); cam.updateProjectionMatrix();
    if (shadow > 0 || time < 2) { shadow--; R.shadowMap.needsUpdate = true; } R.render(B.S, cam);
  } });
  return { spend, C, T, B, get gone() { return gone; }, get flights() { return flights; }, get busy() { return busy; }, f };
}
