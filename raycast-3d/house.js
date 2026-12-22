// 집 한 채를 24×24칸에 짓는다. 한 칸은 1.3m쯤.
export const N = 24;
export const T = { EMPTY: 0, PLASTER: 1, WOOD: 2, STONE: 3, BOOKS: 4, SCREEN: 5, THINX: 6, THINY: 7, PILLAR: 8, LAMP: 9, JAR: 10 };
export const F = { YARD: 0, MARU: 1, ONDOL: 2, EARTH: 3, SLAB: 4, WATER: 5 };
const type = new Uint8Array(N * N), floor = new Uint8Array(N * N), roof = new Uint8Array(N * N), door = new Uint8Array(N * N), id = (x, y) => y * N + x;
const rect = (a, b, c, d, f) => { for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) f(id(x, y), x, y); };
const room = (a, b, c, d, fl, wall = T.PLASTER) => { rect(a, b, c, d, (i, x, y) => { roof[i] = 1; const e = x === a || x === c || y === b || y === d; if (e) { if (!type[i]) type[i] = wall; } else floor[i] = fl; }); };
const set = (x, y, t) => { type[id(x, y)] = t; };
rect(0, 0, 23, 23, (i, x, y) => { if (!x || !y || x === 23 || y === 23) type[i] = T.STONE; });
rect(2, 2, 22, 2, (i) => { roof[i] = 1; floor[i] = F.SLAB; }); rect(2, 10, 22, 10, (i) => { roof[i] = 1; floor[i] = F.SLAB; }); rect(8, 12, 8, 21, (i) => { roof[i] = 1; floor[i] = F.SLAB; });
room(2, 3, 7, 9, F.EARTH, T.WOOD); room(7, 3, 12, 9, F.ONDOL); room(12, 3, 17, 9, F.MARU); room(17, 3, 22, 9, F.ONDOL); room(2, 12, 7, 16, F.ONDOL); room(2, 16, 7, 21, F.MARU); room(10, 20, 14, 23, F.EARTH, T.WOOD);
rect(17, 12, 21, 16, (i) => { roof[i] = 1; floor[i] = F.MARU; }); for (const [x, y] of [[17, 12], [21, 12], [17, 16], [21, 16]]) set(x, y, T.PILLAR); rect(13, 9, 16, 9, (i) => { type[i] = 0; floor[i] = F.MARU; }); set(13, 9, T.PILLAR); set(16, 9, T.PILLAR); for (const x of [2, 7, 12, 17, 22]) set(x, 10, T.PILLAR); for (const y of [12, 17, 21]) set(8, y, T.PILLAR);
rect(17, 18, 21, 21, (i, x, y) => { if (!((x === 17 || x === 21) && (y === 18 || y === 21))) floor[i] = F.WATER; });
const D = (x, y) => { door[id(x, y)] = 2; }, W = (x, y) => { door[id(x, y)] = 1; };
D(5, 9); D(10, 9); D(12, 6); D(17, 6); D(14, 3); D(7, 6); D(20, 9); D(7, 14); D(4, 16); D(7, 18); D(12, 20); for (const [x, y] of [[4, 9], [4, 3], [9, 9], [9, 3], [10, 3], [19, 9], [20, 3], [7, 13], [7, 15], [7, 19], [15, 3], [4, 12], [5, 12]]) W(x, y);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (door[id(x, y)]) type[id(x, y)] = 1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (door[id(x, y)]) { const s = (a, b) => type[id(a, b)] > 0; set(x, y, s(x - 1, y) && s(x + 1, y) ? T.THINX : T.THINY); floor[id(x, y)] = F.MARU; }
for (const y of [13, 14, 15]) set(2, y, T.SCREEN); for (const y of [5, 6, 7]) set(22, y, T.SCREEN); for (const y of [17, 18, 19, 20]) set(2, y, T.BOOKS); for (const x of [3, 4, 5, 6]) set(x, 21, T.BOOKS);
for (const [x, y] of [[3, 1], [4, 1], [5, 1], [7, 1]]) set(x, y, T.JAR);
export const LAMPS = [
  { x: 11, y: 13, n: '마당', s: '' },
  { x: 15, y: 5, n: '대청', s: '앞이 트인 마루방이에요. 바람이 앞뒤로 지나가 여름에 시원하게 지냈어요.' },
  { x: 9, y: 5, n: '안방', s: '바닥을 데우는 온돌방이에요. 노란 바닥은 기름을 먹인 종이 장판이에요.' },
  { x: 4, y: 5, n: '부엌', s: '아궁이에 불을 때면 밥이 되고, 그 열기로 옆방 바닥도 따뜻해졌어요.' },
  { x: 20, y: 5, n: '건넌방', s: '대청을 사이에 두고 안방과 마주 보는 방이라 건넌방이라 불러요.' },
  { x: 6, y: 1, n: '장독대', s: '간장과 된장이 익는 자리예요. 볕과 바람이 잘 드는 곳에 두었어요.' },
  { x: 4, y: 14, n: '사랑방', s: '손님을 맞고 글을 읽던 방이에요. 뒤에 병풍을 둘러 웃바람을 막았어요.' },
  { x: 5, y: 19, n: '책방', s: '책은 눕혀 쌓아 두는 일이 많았어요. 표지가 부드러워 세우면 휘거든요.' },
  { x: 19, y: 14, n: '누마루', s: '경치를 보며 쉬는 마루예요. 보통은 땅에서 띄워 높게 지어요.' },
  { x: 16, y: 19, n: '연못가', s: '물에 비친 불빛을 보세요. 등을 켤수록 연못도 밝아져요.' },
  { x: 11, y: 22, n: '곳간', s: '곡식과 살림을 넣어 두던 곳이에요. 나무판 벽 틈으로 바람이 통해요.' }
]; LAMPS.forEach((l) => set(l.x, l.y, T.LAMP));
export const roomAt = (x, y) => { x |= 0; y |= 0; const R = [[3, 4, 7, 9, '부엌'], [8, 4, 11, 9, '안방'], [12, 3, 17, 9, '대청'], [18, 4, 21, 9, '건넌방'], [3, 13, 7, 15, '사랑방'], [3, 16, 7, 20, '책방'], [17, 12, 21, 16, '누마루'], [15, 17, 22, 22, '연못가'], [11, 20, 13, 22, '곳간'], [1, 1, 22, 2, '뒷마당']]; for (const r of R) if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return r[4]; return '마당'; };
export const map = { type, floor, roof, door, id }; export const open = new Float32Array(N * N);
export const solid = (x, y) => { const i = id(x, y), t = type[i]; if (x < 0 || y < 0 || x >= N || y >= N) return true; if (t === T.THINX || t === T.THINY) return door[i] !== 2 || open[i] < .72; return t > 0 || floor[i] === F.WATER; };
export const walk = (x, y) => { const i = id(x, y), t = type[i]; return x >= 0 && y >= 0 && x < N && y < N && ((!t && floor[i] !== F.WATER) || door[i] === 2); };
export function path(ax, ay, bx, by) { // 너비 우선 찾기
  const from = new Int16Array(N * N).fill(-1), q = [id(ax, ay)]; from[q[0]] = q[0]; for (let h = 0; h < q.length; h++) { const c = q[h], x = c % N, y = (c / N) | 0; if (x === bx && y === by) { const o = []; for (let k = c; k !== from[k]; k = from[k]) o.unshift([k % N + .5, ((k / N) | 0) + .5]); return o; } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (!walk(X, Y)) continue; const k = id(X, Y); if (from[k] < 0) { from[k] = c; q.push(k); } } } return null; }
