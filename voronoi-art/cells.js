// 보로노이 조각: 씨앗마다 이웃과의 수직이등분선으로 잘라 정확한 다각형을 만든다
const B = [-.56, -.06, .56, 1.34];
export function cells(seeds) {
  const n = seeds.length;
  for (let i = 0; i < n; i++) {
    const s = seeds[i]; let poly = [[B[0], B[1], -1], [B[2], B[1], -1], [B[2], B[3], -1], [B[0], B[3], -1]], R = 9; // 꼭짓점 [x, y, 이 변을 만든 이웃]
    const clip = (j) => { if (j === i || j >= n) return; const q = seeds[j], dx = q.x - s.x, dy = q.y - s.y, d = dx * dx + dy * dy; if (d > R || d < 1e-10) return; const mx = (q.x + s.x) / 2, my = (q.y + s.y) / 2; let any = false; const v = poly.map((p) => { const t = (p[0] - mx) * dx + (p[1] - my) * dy; if (t > 1e-12) any = true; return t; }); if (!any) return; const out = []; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], ta = v[k], tb = v[(k + 1) % poly.length]; if (ta <= 0) out.push(a); if ((ta <= 0) !== (tb <= 0)) { const u = ta / (ta - tb), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; out.push([x, y, ta <= 0 ? j : a[2]]); } } if (out.length > 2) poly = out; R = 0; for (const p of poly) R = Math.max(R, (p[0] - s.x) ** 2 + (p[1] - s.y) ** 2); R *= 4; };
    if (s.nb) for (const j of s.nb) clip(j); for (let j = 0; j < n; j++) clip(j); s.poly = poly; s.nb = poly.map((p) => p[2]).filter((j) => j >= 0);
  }
}
export const centroid = (p) => { let a = 0, x = 0, y = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], c = q[0] * r[1] - r[0] * q[1]; a += c; x += (q[0] + r[0]) * c; y += (q[1] + r[1]) * c; } return [x / (3 * a), y / (3 * a), Math.abs(a / 2)]; };
