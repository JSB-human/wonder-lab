/* 첫 화면의 유리 벽. 칸마다 작품 그림이 있고, 누른 자리에서 금이 가며 조각나 떨어지면 뒤의 그림이 드러난다. */
(() => {
  const cv = document.getElementById('wall'), now = document.getElementById('wall-now'); if (!cv) return;
  const g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAME = new Map([...document.querySelectorAll('.tile[data-slug]')].map((t) => [t.dataset.slug, t.querySelector('.tile__title').textContent]));
  // 그림이 센 작품을 먼저 보여 주고, 나머지는 섞어서 뒤에 세운다
  const FIRST = 'black-hole voronoi-art coral-reef spring-mesh fireworks neon-sign weather-globe cloth-sim sand-alchemy kaleidoscope tornado-sim deep-sea bubble-lab pong-ai lofi-mixer ragdoll-play pangaea-drift alchemy domino-chain boids-flock'.split(' ');
  const mix = (a) => { for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let line = [...FIRST, ...mix([...NAME.keys()].filter((s) => !FIRST.includes(s)))], at = 0;
  const pics = new Map(), pic = (s) => { if (!pics.has(s)) { const i = new Image(); i.decoding = 'async'; i.onload = () => { i.t = performance.now(); wake(); }; i.src = `./thumb/m/${s}.webp`; pics.set(s, i); } return pics.get(s); };
  const take = () => { const s = line[at++ % line.length]; pic(s); return s; };
  let W = 0, H = 0, D = 1, cells = [], bits = [], on = true, raf = 0, last = 0, touched = -1e9;

  function size() {
    const w = cv.clientWidth, h = cv.clientHeight; if (w === W && h === H) return;
    D = Math.min(devicePixelRatio || 1, 2); W = w; H = h; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    const nx = W < 560 ? 2 : W < 1000 ? 3 : W < 1500 ? 4 : 5, ny = Math.max(3, Math.round(H / (W / nx * .74))), cw = W / nx, ch = H / ny, old = cells; cells = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = old[cells.length]; cells.push({ x: x * cw, y: y * ch, w: cw, h: ch, s: o?.s || take(), n: o?.n || take() }); }
    bits = []; wake();
  }
  // 그림을 칸에 꽉 차게 (가운데를 잘라서)
  function face(s, x, y, w, h, t) {
    const i = pic(s), a = i.t ? Math.min(1, (t - i.t) / 350) : 0; g.fillStyle = '#1d1b19'; g.fillRect(x, y, w, h); if (!a) return true;
    const k = Math.max(w / 480, h / 270), sw = w / k, sh = h / k; g.globalAlpha = a; g.drawImage(i, (480 - sw) / 2, (270 - sh) / 2, sw, sh, x, y, w, h); g.globalAlpha = 1; return a < 1;
  }
  const edge = (px, py, a, w, h) => { const c = Math.cos(a), s = Math.sin(a), tx = c > 0 ? (w - px) / c : c < 0 ? -px / c : 1e9, ty = s > 0 ? (h - py) / s : s < 0 ? -py / s : 1e9, t = Math.min(tx, ty); return [px + c * t, py + s * t]; };
  function smash(c, px, py, power = 1) {
    if (!pic(c.n).t || c.busy > performance.now()) return false;
    const t0 = performance.now(), s = c.s, n = 11 + (Math.random() * 4 | 0), A = Array.from({ length: n }, (_, i) => (i + Math.random() * .75) / n * Math.PI * 2);
    const R = A.map(() => [.16 + Math.random() * .14, .5 + Math.random() * .2]), corners = [[0, 0], [c.w, 0], [c.w, c.h], [0, c.h]].map((q) => [q, (Math.atan2(q[1] - py, q[0] - px) + Math.PI * 2) % (Math.PI * 2)]);
    if (!still) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = A[i], b = A[j] + (j ? 0 : Math.PI * 2), E = edge(px, py, a, c.w, c.h), F = edge(px, py, b, c.w, c.h), on1 = (P, k) => [px + (P[0] - px) * k, py + (P[1] - py) * k];
      const mid = corners.map(([q, v]) => [q, v < a ? v + Math.PI * 2 : v]).filter(([, v]) => v > a && v < b).sort((u, v) => u[1] - v[1]).map((q) => q[0]);
      for (const poly of [[[px, py], on1(E, R[i][0]), on1(F, R[j][0])], [on1(E, R[i][0]), on1(E, R[i][1]), on1(F, R[j][1]), on1(F, R[j][0])], [on1(E, R[i][1]), E, ...mid, F, on1(F, R[j][1])]]) {
        const mx = poly.reduce((v, p) => v + p[0], 0) / poly.length, my = poly.reduce((v, p) => v + p[1], 0) / poly.length, dx = mx - px, dy = my - py, d = Math.hypot(dx, dy) + 1, v = (120 + 5200 / (d + 18)) * power;
        bits.push({ c, s, poly: poly.map((p) => [p[0] - mx, p[1] - my]), mx, my, x: c.x + mx, y: c.y + my, vx: dx / d * v + (Math.random() - .5) * 60, vy: dy / d * v - 130 * power + (Math.random() - .5) * 60, r: 0, vr: (Math.random() - .5) * 7, f: 0, vf: (Math.random() - .5) * 11, go: t0 + 70 + d * .9 });
      }
    }
    c.s = c.n; c.n = take(); c.busy = t0 + 650; c.lit = t0; if (bits.length > 260) bits.splice(0, bits.length - 260); wake(); return true;
  }
  function draw(t) {
    raf = 0; const dt = Math.min(.034, (t - last) / 1000 || .016); last = t; let more = false;
    g.setTransform(D, 0, 0, D, 0, 0);
    for (const c of cells) { if (face(c.s, c.x, c.y, c.w, c.h, t)) more = more || !!pic(c.s).t; const k = c.lit ? 1 - (t - c.lit) / 500 : 0; if (k > 0) { g.fillStyle = `rgba(255,253,249,${k * .22})`; g.fillRect(c.x, c.y, c.w, c.h); more = true; } }
    g.strokeStyle = '#0f0e0d'; g.lineWidth = 3; g.beginPath(); for (const c of cells) g.rect(c.x, c.y, c.w, c.h); g.stroke();
    g.lineWidth = 1; g.strokeStyle = 'rgba(255,253,249,.14)'; g.beginPath(); for (const c of cells) { g.moveTo(c.x + 2, c.y + c.h - 2); g.lineTo(c.x + 2, c.y + 2); g.lineTo(c.x + c.w - 2, c.y + 2); } g.stroke();
    bits = bits.filter((b) => b.y < H + 140);
    for (const b of bits) {
      if (t > b.go) { b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.f += b.vf * dt; }
      const i = pic(b.s), k = Math.max(b.c.w / 480, b.c.h / 270), dw = 480 * k, dh = 270 * k;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); const fl = Math.cos(b.f); g.scale(Math.abs(fl) < .08 ? .08 : fl, 1);
      g.beginPath(); b.poly.forEach((p, n) => (n ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.save(); g.clip(); g.drawImage(i, (b.c.w - dw) / 2 - b.mx, (b.c.h - dh) / 2 - b.my, dw, dh); if (fl < .75) { g.fillStyle = `rgba(255,253,249,${(.75 - fl) * .2})`; g.fill(); } g.restore();
      g.strokeStyle = 'rgba(255,253,249,.72)'; g.lineWidth = 1; g.stroke(); g.restore();
    }
    if (on && (more || bits.length)) wake();
  }
  const wake = () => { if (!raf && on) raf = requestAnimationFrame(draw); };
  const tell = (s) => { now.hidden = true; now.href = `./${s}/`; now.textContent = `${NAME.get(s)} 해 보기 →`; void now.offsetWidth; now.hidden = false; };
  function tap(e) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, c = cells.find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h); touched = performance.now(); if (c && smash(c, x - c.x, y - c.y, 1.25)) tell(c.s); }
  cv.addEventListener('pointerdown', tap);
  cv.addEventListener('pointermove', (e) => { if (e.buttons) tap(e); });
  // 손대기 전에는 스스로 한 칸씩 깨져 무엇을 하는 화면인지 보여 준다
  if (!still) setTimeout(function auto() { if (on && !document.hidden && performance.now() - touched > 5000) { const up = cells.filter((c) => c.y + c.h / 2 < H * .62); const c = up[Math.random() * up.length | 0]; if (c) smash(c, c.w * (.3 + Math.random() * .4), c.h * (.3 + Math.random() * .4)); } setTimeout(auto, 1900); }, 1100);
  new IntersectionObserver((es) => { on = es[es.length - 1].isIntersecting; if (on) { last = performance.now(); wake(); } }).observe(cv);
  new ResizeObserver(size).observe(cv); size();
})();
