import { HX, HZ, R } from './physics.js';
/* 과제: 놓인 공, 칠 수 있는 횟수, 이겼는지 판정. ev는 이번 한 번에 일어난 일, bs는 멈춘 뒤의 공 */
const pot = (ev, n) => ev.findIndex((e) => e.k === 'pot' && e.a === n), inZone = (bs, z) => { const c = bs[0]; return c.on && Math.hypot(c.x - z.x, c.z - z.z) < z.r; };
export const TASKS = [
  { name: '똑바로 넣기', hint: '1번 공을 가까운 구멍에 넣으세요.', cue: [20, 2], balls: [[1, 60, 25]], look: [2, -14, 106, 57], shots: 1, ok: (ev) => pot(ev, 1) >= 0 && pot(ev, 0) < 0 },
  { name: '그 자리에 멈추기', hint: '2번 공을 가운데 구멍에 넣고 흰 공은 노란 원 안에 세우세요.', cue: [0, -14], balls: [[2, 0, 18]], zone: { x: 0, z: 13, r: 8 }, shots: 1, ok: (ev, bs, t) => pot(ev, 2) >= 0 && inZone(bs, t.zone), tip: '흰 공 가운데보다 조금 아래를 치면 미끄러지다 멈춰요.' },
  { name: '끌어 오기', hint: '3번 공을 넣고, 흰 공을 뒤로 끌어 원 안에 세우세요.', cue: [32, -5], balls: [[3, 62, 20]], zone: { x: 30, z: -7, r: 18 }, look: [6, -30, 106, 57], shots: 1, ok: (ev, bs, t) => pot(ev, 3) >= 0 && inZone(bs, t.zone), tip: '아래쪽을 세게 치면 공이 거꾸로 돌며 뒤로 와요.' },
  { name: '한 번 튕겨 넣기', hint: '4번 공이 쿠션을 먼저 맞고 구멍에 들어가게 치세요.', cue: [-28, 26], balls: [[4, -22, -12]], shots: 1, ok: (ev) => { const p = pot(ev, 4), r = ev.findIndex((e) => e.k === 'rail' && e.a === 4); return p >= 0 && r >= 0 && r < p && pot(ev, 0) < 0; }, tip: '쿠션에 비친 구멍을 겨눈다고 생각해 보세요.' },
  { name: '쿠션부터 맞히기', hint: '검은 공이 길을 막고 있어요. 흰 공을 쿠션에 먼저 튕겨 5번을 넣으세요.', cue: [-20, 20], balls: [[5, 90, 40.5], [8, 14, 23.5], [8, 14, 30.5], [8, 14, 16.5]], shots: 1, ok: (ev) => { const h = ev.findIndex((e) => e.k === 'ball' && e.a === 0), r = ev.findIndex((e) => e.k === 'rail' && e.a === 0); return pot(ev, 5) >= 0 && r >= 0 && r < h && ev[h].b === 5 && pot(ev, 0) < 0; }, tip: '긴 쪽 쿠션에 한 번 튕겨 돌아가세요.' },
  { name: '세 번에 셋', hint: '공 셋을 세 번 안에 모두 넣으세요. 순서는 마음대로예요.', cue: [-30, 6], balls: [[1, 40, 30], [6, 70, -28], [7, -58, -24]], shots: 3, ok: (ev, bs) => bs.slice(1).every((b) => !b.on) }
];
/** 나인볼 모아 놓기. 1번이 맨 앞, 9번이 가운데 */
export function rack(rand) { const o = [2, 3, 4, 5, 6, 7, 8]; for (let i = o.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } const d = 2 * R + 0.03, x0 = HX / 2, q = [1, o[0], o[1], o[2], 9, o[3], o[4], o[5], o[6]]; let k = 0; const out = []; for (const [c, n] of [[0, 1], [1, 2], [2, 3], [3, 2], [4, 1]]) for (let i = 0; i < n; i++) out.push([q[k++], x0 + c * d * 0.8661, (i - (n - 1) / 2) * d]); return out; }
