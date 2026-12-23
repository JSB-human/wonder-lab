/* 물 위에 물감을 떨어뜨려 무늬를 뜨는 마블링.
 * 방울 하나는 다각형 하나. 새 방울이 떨어지면 이미 있던 물감은 그 넓이만큼 밖으로 밀린다:
 *   P' = C + (P - C) * sqrt(1 + r^2 / |P - C|^2)
 * 같은 중심에서 넓이를 조금씩 더하면 끝 모양이 한 번에 넣은 것과 같아서, 번지는 동안을 그대로 보여 줄 수 있다.
 */
const TAU = Math.PI * 2;
export function makeBath(ctx) {
  const D = [], jobs = []; // D: 아래에 깔린 것부터 {c, p:[x,y,…]}, jobs: 진행 중인 움직임
  let W = 1, H = 1, dirty = true, water = '#e9e6df';
  const each = (f, top) => { for (const d of D) { const p = d.p; for (let i = 0; i < p.length; i += 2) f(p, i); if (d === top) break; } dirty = true; }; // top까지만: 나중에 떨어진 안쪽 방울은 밀지 않는다
  /** 늘어난 변에 점을 더해 곡선이 각지지 않게 */
  function refine() {
    const gap = Math.max(9, Math.sqrt(W * H) / 46);
    for (const d of D) { const p = d.p; if (p.length > 760) continue; const q = []; let more = false; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1]; q.push(p[i], p[i + 1]); if (dx * dx + dy * dy > gap * gap) { q.push(p[i] + dx / 2, p[i + 1] + dy / 2); more = true; } } if (more) d.p = q; }
    for (let i = D.length - 1; i >= 0; i--) { const p = D[i].p; let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (let k = 0; k < p.length; k += 2) { a = Math.min(a, p[k]); b = Math.max(b, p[k]); c = Math.min(c, p[k + 1]); e = Math.max(e, p[k + 1]); } if (b < -20 || a > W + 20 || e < -20 || c > H + 20) D.splice(i, 1); }
    while (D.length > 150) { const i = D.findIndex((d) => d.gray); D.splice(Math.max(0, i), 1); }
  }
  const push = (x, y, area, top) => each((p, i) => { const dx = p[i] - x, dy = p[i + 1] - y, d2 = dx * dx + dy * dy; if (d2 < 1e-6) return; const k = Math.sqrt(1 + area / d2); p[i] = x + dx * k; p[i + 1] = y + dy * k; }, top);
  const seed = (x, y, r, c, gray) => { const n = 46, p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } const d = { c, p, gray }; D.push(d); return d; };
  const job = (dur, f, wait = 0) => jobs.push({ t: -wait, dur, f, last: 0 });
  const api = {
    D, get busy() { return jobs.length > 0; }, set water(c) { water = c; dirty = true; },
    size(w, h) { if (D.length && W > 1) { const kx = w / W, ky = h / H; each((p, i) => { p[i] *= kx; p[i + 1] *= ky; }); } W = w; H = h; dirty = true; },
    /** 방울 하나. dur 초 동안 반지름 r까지 번진다 */
    drop(x, y, r, c, { dur = .5, wait = 0, gray = false } = {}) {
      if (!dur) { push(x, y, r * r); seed(x, y, r, c, gray); refine(); return; }
      let me = null; job(dur, (e, de) => { if (!me) { push(x, y, 1); me = seed(x, y, 1, c, gray); } push(x, y, r * r * de, me); if (e >= 1) refine(); }, wait);
    },
    /** 빗질: 나란한 살이 번갈아 반대로 지나간다. a는 방향, z는 끌리는 거리 */
    comb(a, z, gap, dur = .7, alt = true) {
      const mx = Math.cos(a), my = Math.sin(a), u = gap * .3; let n = 0;
      const f = (e, de) => { each((p, i) => { const d = (-p[i] * my + p[i + 1] * mx) / gap, k = Math.round(d), s = Math.exp(-Math.abs(d - k) * gap / u) * (alt && k & 1 ? -1 : 1) * z * de; p[i] += mx * s; p[i + 1] += my * s; }); if (++n % 6 === 0 || e >= 1) refine(); };
      if (dur) job(dur, f); else for (let i = 0; i < 6; i++) f((i + 1) / 6, 1 / 6);
    },
    /** 소용돌이: 가운데일수록 많이 돈다 */
    swirl(x, y, turn, size, dur = 1.2) {
      let n = 0; const f = (e, de) => { each((p, i) => { const dx = p[i] - x, dy = p[i + 1] - y, a = turn * de * Math.exp(-Math.hypot(dx, dy) / size), c = Math.cos(a), s = Math.sin(a); p[i] = x + dx * c - dy * s; p[i + 1] = y + dx * s + dy * c; }); if (++n % 6 === 0 || e >= 1) refine(); };
      if (dur) job(dur, f); else for (let i = 0; i < 8; i++) f((i + 1) / 8, 1 / 8);
    },
    /** 손가락으로 젓기 */
    stir(x, y, dx, dy, size) { each((p, i) => { const ax = p[i] - x, ay = p[i + 1] - y, k = Math.exp(-(ax * ax + ay * ay) / (2 * size * size)); p[i] += dx * k; p[i + 1] += dy * k; }); refine(); },
    settle() { for (const j of jobs.splice(0)) j.f(1, 1 - j.last); },
    /** 그릴 것이 있을 때만 그린다 */
    tick(dt) {
      for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; j.t += dt; if (j.t <= 0) continue; const u = Math.min(1, j.t / j.dur), e = 1 - (1 - u) ** 3; j.f(e, e - j.last); j.last = e; if (u >= 1) jobs.splice(i, 1); }
      if (dirty) { dirty = false; api.paint(ctx, W, H); return true; } return false;
    },
    paint(g, w, h) {
      g.fillStyle = water; g.fillRect(0, 0, w, h); g.save(); const k = Math.max(w / W, h / H); g.translate(w / 2 - W * k / 2, h / 2 - H * k / 2); g.scale(k, k); g.lineJoin = 'round';
      for (const d of D) { const p = d.p, n = p.length; g.fillStyle = d.c; g.beginPath(); g.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2); for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[j]) / 2, (p[i + 1] + p[j + 1]) / 2); } g.fill(); }
      g.restore();
    }
  };
  return api;
}
