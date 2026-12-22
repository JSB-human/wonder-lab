// 임의 모양의 라이츠 아웃을 GF(2) 연립방정식으로 푼다. 영공간을 모두 훑어 가장 적게 누르는 풀이를 고른다.
export function neighbors(map) { // map: 문자열 배열, 'o'가 창문
  const cells = [], at = {}; map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'o') { at[r + ',' + c] = cells.length; cells.push([r, c]); } }));
  return { cells, near: cells.map(([r, c]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => at[(r + a) + ',' + (c + b)]).filter((i) => i !== undefined)) };
}
export function solver(near) {
  const n = near.length, N = BigInt(n), row = near.map((v, i) => v.reduce((a, j) => a | (1n << BigInt(j)), 0n) | (1n << (N + BigInt(i)))), piv = []; let r = 0; // 오른쪽 n비트에 행 연산을 기록
  for (let c = 0; c < n && r < n; c++) { const b = 1n << BigInt(c); let p = r; while (p < n && !(row[p] & b)) p++; if (p === n) continue; [row[r], row[p]] = [row[p], row[r]]; for (let i = 0; i < n; i++) if (i !== r && row[i] & b) row[i] ^= row[r]; piv.push(c); r++; }
  const low = (1n << N) - 1n, free = [...Array(n).keys()].filter((c) => !piv.includes(c)), nul = free.map((f) => piv.reduce((v, c, i) => (row[i] >> BigInt(f)) & 1n ? v | (1n << BigInt(c)) : v, 1n << BigInt(f)));
  const pop = (v) => { let k = 0; while (v) { v &= v - 1n; k++; } return k; };
  return (lit) => { const L = lit.reduce((a, v, i) => (v ? a | (1n << BigInt(i)) : a), 0n); let x = 0n; for (let i = 0; i < n; i++) { const odd = pop((row[i] >> N) & L) & 1; if (i < r) { if (odd) x |= 1n << BigInt(piv[i]); } else if (odd) return null; }
    let best = x, k = pop(x); for (let m = 1; m < 1 << nul.length; m++) { let y = x; nul.forEach((v, i) => { if ((m >> i) & 1) y ^= v; }); const q = pop(y); if (q < k) { k = q; best = y; } } best &= low; return [...Array(n).keys()].filter((i) => (best >> BigInt(i)) & 1n); };
}
