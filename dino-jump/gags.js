// 부딪힌 자리마다 다른 꼴이 되는 백구, 길에서 만나 따라오는 동네 강아지들
import { DRAW, dog, ell, poly } from './art.js';
import { rng, clamp } from '../lib/kit.js';
export const PACK = [
  { n: '누렁이', at: 100, s: .74, c: ['#e8b871', '#cf9a52', '#a9773a'] }, { n: '검둥이', at: 300, s: .8, c: ['#4d4744', '#38332f', '#262220'] },
  { n: '점박이', at: 600, s: .7, c: ['#f6efe2', '#a86b42', '#8a5533'] }, { n: '꼬마', at: 900, s: .56, c: ['#f3d9c4', '#dcb393', '#b98d6c'] }
];
const T = Math.PI * 2, HX = 34, HY = -62; // 머리가 있는 자리
/** 백구를 그리기 전에: 몸이 가려지는 경우. true면 백구를 따로 그리지 않는다 */
export function before(x, k, o, st) {
  if (k === 'straw') { // 짚더미에 머리부터 박혀 엉덩이만 보인다
    x.save(); x.beginPath(); x.rect(-120, -140, 128, 160); x.clip(); x.translate(4, -4); x.rotate(.16 + Math.sin(st.t * 16) * .03); dog(x, { ph: .2 + Math.sin(st.t * 14) * .06, t: st.t * 2.2, sad: 1 }); x.restore();
    x.strokeStyle = '#f0c65c'; x.lineWidth = 3; x.lineCap = 'round'; const R = rng(5); for (let i = 0; i < 16; i++) { const X = 2 + R() * 14, Y = -8 - R() * 54, a = 2.4 + R() * 1.6; x.beginPath(); x.moveTo(X + 8, Y); x.lineTo(X + Math.cos(a) * 20, Y + Math.sin(a) * 14); x.stroke(); } return true;
  }
  if (k === 'tiller') { x.translate(-6, -58 + Math.sin(st.t * 40)); x.scale(.92, .92); dog(x, { ph: .25, duck: 1, blink: 1, t: st.t }); return true; } // 짐칸에 얹혀 간다
  return false;
}
/** 백구를 그린 뒤 같은 자리에: 머리에 얹힌 것. a는 백구가 기운 각 */
export function after(x, k, st, a) {
  const t = st.dead, pop = clamp(t * 6), z = pop < 1 ? pop * (1.7 - .7 * pop) : 1; x.save(); x.translate(HX + 3, HY); x.rotate(-a); x.scale(z, z);
  if (k === 'jar') { // 장독을 뒤집어썼다
    x.rotate(.1 + Math.sin(st.t * 5) * .05); x.beginPath(); x.moveTo(-17, 17); x.bezierCurveTo(-34, 2, -30, -26, -14, -36); x.lineTo(14, -36); x.bezierCurveTo(30, -26, 34, 2, 17, 17); x.closePath(); x.fillStyle = '#7b3f28'; x.fill(); x.save(); x.clip(); ell(x, 11, -14, 9, 26, .1, '#a55c3b'); x.fillStyle = '#5d2d1c'; x.fillRect(-40, -8, 80, 4); x.restore(); ell(x, 0, 16, 19, 5, 0, '#5d2d1c');
    for (const m of [-9, 9]) { ell(x, m, -18, 7, 7.5, 0, '#23120b'); ell(x, m + 1, -18, 5, st.t % 2.4 > 2.25 ? .8 : 5.4, 0, '#fff'); ell(x, m + 1 + Math.sin(st.t * 2.4) * 2, -17.5, 2.4, st.t % 2.4 > 2.25 ? .4 : 2.8, 0, '#2b2422'); }
  } else if (k === 'laundry') { // 이불 홑청을 뒤집어쓴 꼴
    const w = (i) => Math.sin(st.t * 6 + i) * 2.4; x.fillStyle = '#fffaf0'; x.beginPath(); x.moveTo(-60, 46 + w(0)); x.quadraticCurveTo(-52, -4, -22, -12); x.quadraticCurveTo(-14, -26, 4, -25); x.quadraticCurveTo(26, -24, 27, -2); x.quadraticCurveTo(30, 20, 34, 38 + w(1)); for (let i = 0; i < 5; i++) x.quadraticCurveTo(24 - i * 19, 52 + w(i), 15 - i * 19, 42 + w(i + 2)); x.closePath(); x.fill(); x.strokeStyle = '#d43d2a'; x.lineWidth = 4; x.beginPath(); x.moveTo(-56, 32 + w(0)); x.quadraticCurveTo(-10, 40, 31, 26 + w(1)); x.stroke(); x.strokeStyle = 'rgba(120,100,70,.25)'; x.lineWidth = 2; for (const q of [-34, -12, 12]) { x.beginPath(); x.moveTo(q, 0); x.quadraticCurveTo(q - 4, 20, q - 2, 38); x.stroke(); }
    for (const m of [0, 15]) ell(x, m, -6, 4.6, st.t % 2.4 > 2.25 ? .8 : 6, 0, '#2b2422'); ell(x, 9, 7, 3.4, 2.6, 0, '#2b2422');
  } else if (k === 'hen') { x.translate(-14, -8 - Math.abs(Math.sin(st.t * 3)) * 3); x.scale(.95, .95); DRAW.hen(x, { w: 34, h: 40 }, {}, st.t * .35);
  } else if (k === 'birds') { for (let i = 0; i < 3; i++) { const b = st.t * 3.4 + i * 2.09, d = Math.sin(b); x.save(); x.translate(Math.cos(b) * 36, -30 + d * 9); x.scale(Math.sin(b) > 0 ? .8 : -.8, .8); x.translate(-14, 10); ell(x, 14, -10, 12, 8.5, 0, '#8f5c36'); ell(x, 12, -7, 8, 5, 0, '#f3dfc0'); ell(x, 3, -14, 7, 6.5, 0, '#7a4a2a'); ell(x, 1, -15, 1.6, 1.8, 0, '#20140d'); poly(x, [[-3, -15], [-9, -12], [-3, -11]], '#3a2b22'); poly(x, [[12, -13], [28, -13 - Math.sin(st.t * 26 + i) * 14], [22, -7]], '#6a3f22'); x.restore(); }
  } else if (k === 'brook') { x.translate(-2, -20 + Math.sin(st.t * 4) * 1.5); x.rotate(Math.sin(st.t * 11) * .22); ell(x, 0, 0, 15, 7.5, 0, '#e98a4b'); ell(x, 2, 2, 11, 4, 0, '#f7c99a'); poly(x, [[-13, 0], [-25, -9], [-22, 0], [-25, 9]], '#d06a32'); ell(x, 8, -1.5, 2.2, 2.4, 0, '#2b2422');
  } x.restore();
}
