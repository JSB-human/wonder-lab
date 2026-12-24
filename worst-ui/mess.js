import { $, $$, audio, haptic, clamp, reduced } from '../lib/kit.js';

/* 누리집이 망가지는 장면: 아무 데나 찍히는 도장, 금 가는 화면, 끼어드는 이웃 창, 무너지는 마지막 */
const layer = document.createElement('div'); layer.className = 'mess'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
const rnd = (a, b) => a + Math.random() * (b - a);
export const count = { ink: 0, crack: 0, gag: 0, fell: 0 };

/** 빨간 도장. 두드린 자리에 비뚤게 찍히고 천천히 마른다 */
export function ink(x, y, text, big = 1, life = 2300) {
  count.ink++; const el = document.createElement('b'); el.className = 'ink'; el.textContent = text; layer.append(el); const w = el.offsetWidth / 2 * big + 6;
  el.style.left = `${clamp(x, w, innerWidth - w)}px`; el.style.top = `${clamp(y, 24, innerHeight - 24)}px`; const r = rnd(-22, 22), at = `translate(-50%, -50%) rotate(${r}deg)`;
  if (reduced()) setTimeout(() => el.remove(), 1400); else el.animate([{ transform: `${at} scale(${2.3 * big})`, opacity: 0 }, { transform: `${at} scale(${.88 * big})`, opacity: 1, offset: .05 }, { transform: `${at} scale(${big})`, opacity: .95, offset: .09 }, { transform: `${at} scale(${big})`, opacity: .9, offset: .72 }, { transform: `${at} scale(${big})`, opacity: 0 }], { duration: life, easing: 'linear' }).onfinish = () => el.remove();
  const all = $$('.ink', layer); if (all.length > 16) all[0].remove();
}
/** 다음 단계로 넘어가면 앞 단계에 찍힌 도장은 걷는다 */
export const wipe = () => $$('.ink', layer).forEach((el) => { el.style.visibility = 'hidden'; });
/** 창 전체가 흔들린다 */
export function quake(n = 1) { if (reduced()) return; const k = 5 * n; $('#desk').animate([[0, 0], [-k, k * .6], [k * .8, -k * .5], [-k * .5, -k * .3], [k * .25, k * .2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 190 + 90 * n }); }
/** 화면에 금이 간다. 끝날 때까지 남는다 */
export function crack(x, y, size = 1) {
  count.crack++; const L = 110 * size, n = 8, rays = Array.from({ length: n }, (_, i) => { let a = i / n * 6.283 + rnd(-.25, .25), r = 0, px = 0, py = 0; const p = [[0, 0]]; const len = L * rnd(.55, 1.25); while (r < len) { const s = len * rnd(.2, .38); r += s; a += rnd(-.28, .28); px += Math.cos(a) * s; py += Math.sin(a) * s; p.push([px, py]); } return p; });
  let d = rays.map((p) => `M${p.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}`).join(''); for (let i = 0; i < n; i++) { const a = rays[i], b = rays[(i + 1) % n]; for (const k of [1, 2]) if (a[k] && b[k] && Math.random() < .72) d += `M${a[k].map((v) => v.toFixed(1)).join(' ')}L${b[k].map((v) => v.toFixed(1)).join(' ')}`; }
  layer.insertAdjacentHTML('beforeend', `<svg class="crack" style="left:${x}px;top:${y}px" viewBox="-200 -200 400 400"><path d="${d}" stroke="#1d1a14" stroke-opacity=".5" stroke-width="2.4" transform="translate(1.2 1.6)"/><path d="${d}" stroke="#fff" stroke-opacity=".95" stroke-width="1.5"/></svg>`);
  audio.noise({ dur: .22, gain: .16, freq: 5200, q: .8 }); [2900, 3700, 4600].forEach((f, i) => audio.tone({ freq: f * rnd(.95, 1.05), dur: .16, gain: .03, at: audio.now + .02 + i * .045 })); haptic(24); quake(1.2);
}
/** 이웃과 기계가 멋대로 띄우는 창. 손을 막지 않고 잠시 뒤 사라진다 */
export function gag(title, text, y = .24, ms = 2300) {
  count.gag++; $$('.gagw', layer).forEach((g) => g.remove()); const el = document.createElement('div'); el.className = 'win gagw'; el.innerHTML = '<div class="bar"><span></span><i></i></div><p></p>'; $('span', el).textContent = title; $('p', el).textContent = text; layer.append(el);
  const site = $('#site').getBoundingClientRect(), left = Math.random() < .5; el.style.left = `${clamp(site.left + (left ? 14 : site.width - el.offsetWidth - 14), 8, innerWidth - el.offsetWidth - 8)}px`; el.style.top = `${y * innerHeight}px`;
  audio.tone({ freq: 900, type: 'square', dur: .05, gain: .03, cutoff: 2600 }); audio.tone({ freq: 640, type: 'square', dur: .07, gain: .03, cutoff: 2600, at: audio.now + .06 });
  if (reduced()) { setTimeout(() => el.remove(), ms); return; }
  const r = left ? -2.5 : 2.5; el.animate([{ transform: `translateX(${left ? -130 : 130}%) rotate(${r * 3}deg)` }, { transform: `translateX(${left ? 5 : -5}%) rotate(${r}deg)`, offset: .09 }, { transform: `rotate(${r}deg)`, offset: .14 }, { transform: `rotate(${r}deg)`, offset: .86, opacity: 1 }, { transform: `translateY(60px) rotate(${r * 4}deg)`, opacity: 0 }], { duration: ms }).onfinish = () => el.remove();
}
/** 마지막 한 방: 누리집이 부품째 떨어지고 창까지 내려앉은 다음 done */
export function collapse(done) {
  const site = $('#site'), page = $('#page'), stage = $$('.stage').find((s) => !s.hidden), run = [], floor = innerHeight - 10; page.style.overflow = 'visible'; site.classList.add('is-ruin'); quake(3); count.fell++;
  const parts = [$('.hp', stage), $('.desc', stage), $('h2', stage), ...$$('.nav li'), $('.fake'), $('.arena', stage)];
  audio.noise({ dur: 2.1, band: 'lowpass', freq: 240, slideTo: 90, gain: .42 });
  parts.forEach((el, i) => { const b = el.getBoundingClientRect(), D = Math.max(20, floor - b.bottom + b.height * .1), t = 420 + Math.sqrt(D) * 17, late = 60 + i * 62 + rnd(0, 60), r = rnd(4, 26) * (i % 2 ? 1 : -1) * Math.min(1, 260 / b.width); el.style.position ||= 'relative';
    run.push(el.animate([{ transform: 'none' }, { transform: `rotate(${r * .3}deg)`, offset: .16, easing: 'cubic-bezier(.55, 0, .95, .55)' }, { transform: `translateY(${D}px) rotate(${r}deg)`, offset: .66, easing: 'ease-out' }, { transform: `translateY(${D - 26}px) rotate(${r * 1.25}deg)`, offset: .8, easing: 'ease-in' }, { transform: `translateY(${D}px) rotate(${r * 1.1}deg)` }], { duration: t, delay: late, fill: 'both' }));
    const at = audio.now + (late + t * .66) / 1000; if (i % 2 === 0) { audio.tone({ freq: 210 - i * 9 + rnd(-20, 20), slideTo: 70, dur: .13, gain: .16, at }); audio.noise({ dur: .06, gain: .11, freq: 900 + i * 130, at }); } });
  const out = 1420; run.push(site.animate([{ transform: 'none' }, { transform: 'rotate(7deg)', offset: .3, easing: 'ease-in-out' }, { transform: 'rotate(4.5deg)', offset: .45, easing: 'cubic-bezier(.55, 0, .95, .6)' }, { transform: `translateY(${innerHeight * 1.25}px) rotate(15deg)` }], { duration: 900, delay: out, fill: 'both' })); site.style.transformOrigin = '0 0';
  if (innerWidth > 860) for (const [k, el] of [$('#gauge'), $('#ad')].entries()) run.push(el.animate([{ transform: 'rotate(1deg)' }, { transform: `rotate(${k ? -9 : 11}deg)`, offset: .25, easing: 'cubic-bezier(.55, 0, .95, .6)' }, { transform: `translateY(${innerHeight}px) rotate(${k ? -40 : 34}deg)` }], { duration: 1000, delay: 700 + k * 260, fill: 'both' }));
  audio.tone({ freq: 640, slideTo: 90, dur: .62, gain: .06, type: 'triangle', at: audio.now + (out + 380) / 1000 }); setTimeout(() => { audio.tone({ freq: 95, slideTo: 38, dur: .4, gain: .4 }); audio.noise({ dur: .5, gain: .2, freq: 3200, slideTo: 700, send: .3 }); haptic([30, 40, 60]); }, out + 860);
  setTimeout(() => { run.forEach((a) => a.cancel()); parts.forEach((el) => { el.style.position = ''; }); page.style.overflow = ''; site.style.transformOrigin = ''; site.classList.remove('is-ruin'); $$('.crack', layer).forEach((c) => c.remove()); done(); }, out + 1150);
}
/** 새 창이 확인서를 매달고 내려오고, 도우미가 몸으로 도장을 찍는다 */
export function deliver(face, grade, hit) {
  $('#site').animate([{ transform: 'translateY(-112%) rotate(-6deg)', easing: 'cubic-bezier(.5, 0, .9, .6)' }, { transform: 'translateY(0) rotate(1.6deg)', offset: .55, easing: 'ease-out' }, { transform: 'translateY(-16px) rotate(-.8deg)', offset: .75, easing: 'ease-in' }, { transform: 'none' }], { duration: 720 });
  audio.tone({ freq: 120, slideTo: 46, dur: .22, gain: .3, at: audio.now + .4 });
  setTimeout(() => { const a = face.getBoundingClientRect(), b = grade.getBoundingClientRect(), el = face.cloneNode(true); el.style.cssText = `position:absolute;left:${a.left}px;top:${a.top}px;width:${a.width}px;transform-origin:50% 60%`; layer.append(el); face.style.visibility = 'hidden'; const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height * .6, s = b.width / a.width * 1.25;
    audio.tone({ freq: 210, slideTo: 760, dur: .42, gain: .07, type: 'triangle' });
    el.animate([{ transform: 'none' }, { transform: 'translateY(6px) scale(1.2, .75)', offset: .08 }, { transform: `translate(${x * .55}px, ${Math.min(y, 0) - 60}px) rotate(-14deg) scale(${s * .9})`, offset: .34 }, { transform: `translate(${x}px, ${y - 90}px) rotate(10deg) scale(${s * 1.25})`, offset: .46, easing: 'cubic-bezier(.7, 0, 1, .7)' }, { transform: `translate(${x}px, ${y}px) rotate(13deg) scale(${s * 1.16}, ${s * .78})`, offset: .55 }, { transform: `translate(${x}px, ${y}px) rotate(13deg) scale(${s})`, offset: .68, easing: 'ease-in-out' }, { transform: `translate(${x * .5}px, ${y - 70}px) rotate(0deg) scale(${(s + 1) / 2})`, offset: .84, easing: 'ease-in' }, { transform: 'none' }], { duration: 1500 }).onfinish = () => { el.remove(); face.style.visibility = ''; };
    setTimeout(() => { grade.classList.add('is-in'); quake(2.4); hit(); }, 825); }, 620);
}
