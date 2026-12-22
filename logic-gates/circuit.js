/* 회로 계산과 과제. 그림과 따로 두어 검사에서 그대로 쓴다 */
export const GATE = {
  and: { n: 2, name: 'AND', ko: '둘 다', col: '#b93a22', f: (a, b) => a & b },
  or: { n: 2, name: 'OR', ko: '하나라도', col: '#245c96', f: (a, b) => a | b },
  not: { n: 1, name: 'NOT', ko: '거꾸로', col: '#35312b', f: (a) => 1 - a },
  xor: { n: 2, name: 'XOR', ko: '하나만', col: '#2c6e46', f: (a, b) => a ^ b },
  nand: { n: 2, name: 'NAND', ko: '둘 다는 아님', col: '#74431f', f: (a, b) => 1 - (a & b) },
  nor: { n: 2, name: 'NOR', ko: '둘 다 꺼짐', col: '#51606b', f: (a, b) => 1 - (a | b) }
};
const maj = (a, b, c) => (a + b + c >= 2 ? 1 : 0);
export const LEVELS = [
  { t: '첫 불', in: 1, out: ['전구'], parts: {}, f: (a) => [a], q: '스위치의 단자에서 전구의 단자까지 전선을 끌어다 이으세요. 스위치를 누르면 켜집니다.', a: '전기가 흐를 길이 생기면 불이 켜져요. 켜짐은 1, 꺼짐은 0으로 적습니다.' },
  { t: '둘 다', in: 2, out: ['전구'], parts: { and: 1 }, f: (a, b) => [a & b], q: '스위치 두 개를 모두 켰을 때만 불이 들어오게 해 보세요.', a: 'AND는 들어오는 것이 모두 1일 때만 1을 내보내요. 두 손으로 함께 눌러야 움직이는 안전 단추가 이런 식입니다.' },
  { t: '하나라도', in: 2, out: ['전구'], parts: { or: 1 }, f: (a, b) => [a | b], q: '둘 중 하나라도 켜면 불이 들어오게 해 보세요.', a: 'OR는 하나라도 1이면 1이에요. 버스 하차 벨은 어느 자리에서 눌러도 울리죠.' },
  { t: '거꾸로', in: 1, out: ['전구'], parts: { not: 1 }, f: (a) => [1 - a], q: '스위치를 끄면 켜지고, 켜면 꺼지게 해 보세요.', a: 'NOT은 받은 것을 뒤집어요. 문을 닫으면 꺼지는 냉장고 등처럼요.' },
  { t: '둘 다는 아님', in: 2, out: ['전구'], parts: { and: 1, not: 1 }, f: (a, b) => [1 - (a & b)], q: '둘 다 켰을 때만 꺼지게 해 보세요. 부품 두 개를 이어 붙이면 됩니다.', a: 'AND 뒤에 NOT을 붙이면 NAND가 돼요. 이 부품 하나만 여러 개 있으면 다른 모든 논리 부품을 만들 수 있습니다.' },
  { t: '계단 전등', in: 2, out: ['전구'], parts: { or: 1, and: 2, not: 1 }, f: (a, b) => [a ^ b], q: '계단 아래위의 두 스위치예요. 어느 쪽을 눌러도 불이 바뀌게 해 보세요.', a: '둘이 서로 다를 때만 1이 되는 XOR를 만들었어요. 하나라도 켜졌고, 둘 다는 아닌 때입니다.' },
  { t: '세 사람 투표', in: 3, out: ['통과'], parts: { and: 3, or: 2 }, f: (a, b, c) => [maj(a, b, c)], q: '세 사람 중 두 명 이상이 찬성하면 불이 들어오게 해 보세요.', a: '두 사람씩 짝지은 AND 셋을 OR로 모았어요. 하나가 고장 나도 나머지 둘을 믿는 장치에 이런 다수결 회로를 씁니다.' },
  { t: 'NAND로 거꾸로', in: 1, out: ['전구'], parts: { nand: 1 }, f: (a) => [1 - a], q: 'NAND 하나로 NOT을 만들어 보세요. 한 단자에서 전선을 여러 가닥 뽑을 수 있어요.', a: '두 입구에 같은 신호를 넣으면 NAND는 NOT처럼 움직여요.' },
  { t: 'NAND로 하나라도', in: 2, out: ['전구'], parts: { nand: 3 }, f: (a, b) => [a | b], q: 'NAND 셋으로 OR를 만들어 보세요.', a: '둘 다 뒤집은 다음 NAND에 넣으면 OR가 됩니다. 드모르간의 법칙이에요.' },
  { t: '1 더하기 1', in: 2, out: ['합', '올림'], parts: { xor: 1, and: 1 }, f: (a, b) => [a ^ b, a & b], add: true, q: '이진수 한 자리 덧셈이에요. 1+1은 10이라서 합은 0, 올림은 1이 됩니다.', a: '반가산기예요. 부품 두 개가 한 자리 덧셈을 해냈습니다. 컴퓨터의 덧셈은 여기서 시작해요.' },
  { t: '셋을 더하기', in: 3, out: ['합', '올림'], parts: { xor: 2, and: 2, or: 1 }, f: (a, b, c) => [a ^ b ^ c, maj(a, b, c)], add: true, q: '아랫자리에서 올라온 것까지 셋을 더해 보세요. 반가산기 두 개를 이어 붙이면 돼요.', a: '전가산기예요. 이것을 여덟 개 줄지어 이으면 0부터 255까지의 수 두 개를 더할 수 있습니다.' },
  { t: '자유 배선', in: 3, out: ['전구 1', '전구 2'], parts: { and: 9, or: 9, not: 9, xor: 9, nand: 9, nor: 9 }, free: true, q: '마음껏 이어 보세요. NOR 둘의 출구를 서로의 입구에 엇갈려 이으면, 마지막에 누른 스위치를 기억해요.' }
];
/* nodes: [{ id, type, ins: [id|null] }]. 스위치는 type 'sw', 전구는 'lamp' */
export function stepNet(nodes, val, sw) { let ch = false; for (const n of nodes) { let v; if (n.type === 'sw') v = sw[n.k]; else { const a = n.ins.map((s) => (s === null ? 0 : val.get(s) || 0)); v = n.type === 'lamp' ? a[0] : GATE[n.type].f(...a); } if ((val.get(n.id) || 0) !== v) { val.set(n.id, v); ch = true; } } return ch; }
export function settle(nodes, sw) { const val = new Map(); for (let i = 0; i < 80; i++) if (!stepNet(nodes, val, sw)) return val; return null; }
export const combos = (n) => Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, k) => (i >> (n - 1 - k)) & 1));
export function judge(nodes, L) { return combos(L.in).map((sw) => { const val = settle(nodes, sw), want = L.f ? L.f(...sw) : null, lamps = nodes.filter((n) => n.type === 'lamp'), got = val && lamps.map((n) => (n.ins[0] === null ? null : val.get(n.id) || 0)); return { sw, want, got, ok: want ? want.map((w, i) => !!got && got[i] === w) : null }; }); }
