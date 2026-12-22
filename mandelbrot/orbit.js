// 기준 궤도: 화면 가운데 점 하나만 큰 정수(소수점 아래 160비트)로 아주 정밀하게 계산한다
const P = 160n;
onmessage = ({ data: { id, cx, cy, n } }) => {
  const out = new Float32Array(Math.ceil(n / 1024) * 2048); let x = 0n, y = 0n, i = 0, f = 2 ** -80;
  for (; i < n; i++) { const X = Number(x >> 80n) * f, Y = Number(y >> 80n) * f; out[i * 2] = X; out[i * 2 + 1] = Y; if (X * X + Y * Y > 1e4) { i++; break; } const xx = x * x, yy = y * y; y = ((x * y) >> (P - 1n)) + cy; x = ((xx - yy) >> P) + cx; }
  postMessage({ id, len: i, out }, [out.buffer]);
};
