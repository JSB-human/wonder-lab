/* 답하면 착시가 눈앞에서 풀렸다가 다시 감기는 과정. 값마다 [초, 값]을 이어 적는다.
   k는 증거를 드러낸 정도(0~1), v는 조절값이고 null이면 원래 값이다. hit은 ‘탁’ 소리가 나는 때, word는 마지막 ‘탁’에 떠오르는 말이다. */
const K = (a, b, c, d) => [[a, 0], [b, 1], [c, 1], [d, 0]];
export const SHOW = {
  checker: { word: '같은 회색이에요', cx: [[0.35, 0], [1.15, 46], [2.1, 46], [2.7, 0]], cy: [[0.35, 0], [1.15, 72], [2.1, 72], [2.7, 0]], v: [[2.9, 0], [3.6, 100], [6, 100], [6.6, 0]], k: K(4, 4.9, 6, 6.8), hit: [1.15, 3.6], end: 6.8 },
  cafewall: { word: '모두 수평이에요', k: K(0.3, 1.5, 5.2, 5.8), v: [[1.8, null], [3, 0], [3.7, 0], [4.9, null]], hit: [3], end: 5.8 },
  ponzo: { word: '같은 길이예요', k: K(0.4, 1.3, 2.7, 3.6), hit: [1.3], end: 3.6 },
  ebbinghaus: { word: '같은 크기예요', v: [[0.4, null], [1.3, 0], [1.8, 0], [2.5, null]], k: K(2.9, 3.8, 5, 5.8), hit: [3.8], end: 5.8 },
  zollner: { word: '모두 나란해요', v: [[0.4, null], [1.6, 0], [3.4, 0], [4.6, null]], k: K(1.7, 2.3, 3.2, 3.6), hit: [2.3], end: 4.6 },
  kanizsa: { word: '삼각형은 없어요', v: [[0.4, null], [1.5, 60], [2, 60], [2.8, null]], k: K(3.2, 4, 5, 5.7), hit: [1.5, 4], end: 5.7 },
  snakes: { word: '멈춘 그림이에요', k: K(0.4, 1.3, 3, 3.8), hit: [1.3], end: 3.8 },
  moire: { word: '줄무늬뿐이에요', k: K(0.3, 1.7, 2.5, 3.6), hit: [1.7], end: 3.6 },
  spiral: { word: '멈춘 그림이에요', k: K(0.3, 1.5, 3.2, 3.8), hit: [1.5], end: 3.8 },
  afterimage: { word: '원래 색이에요', k: K(0.4, 1.7, 3.6, 4.6), hit: [1.7], end: 4.6 },
  benham: { word: '흑백뿐이에요', k: K(0.3, 1.2, 3.4, 4.2), hit: [1.2], end: 4.2 },
  sphere: { word: '앞은 노랑, 뒤는 파랑', k: K(0.4, 1.3, 3.8, 4.6), hit: [1.3], end: 4.6 },
  lilac: { word: '초록은 없어요', k: K(0.3, 1, 3.4, 4), hit: [1], end: 4 },
  mib: { word: '노란 점은 그대로예요', k: K(0.3, 1.1, 3.2, 3.9), hit: [1.1], end: 3.9 },
  grid: { word: '흰 점뿐이에요', k: K(0.4, 1.4, 2.8, 3.8), hit: [1.4], end: 3.8 }
};
/** t초의 값. 사이는 부드럽게 잇는다 */
export function valueAt(track, t, base) {
  const v = (q) => (q === null ? base : q); if (t <= track[0][0]) return v(track[0][1]);
  for (let i = 1; i < track.length; i++) if (t < track[i][0]) { const [a, p] = track[i - 1], [b, q] = track[i], u = (t - a) / (b - a), e = u * u * (3 - 2 * u); return v(p) + (v(q) - v(p)) * e; }
  return v(track.at(-1)[1]);
}
