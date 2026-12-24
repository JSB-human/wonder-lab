export async function play({ page, check, mobile, shot }) {
  const get = (f, a) => page.evaluate(f, a);
  // 판 회전이 원본 모형(GPlates Web Service, MERDITH2021)의 재구성 좌표와 같은지
  const err = await get(() => { const L = __lab, ref = { 200: [[127, 37, 601, -177.1864, 54.3222], [78, 20, 501, 52.2228, -28.3196], [-60, -10, 201, -16.3333, -18.8717], [20, 0, 701, 16.914, -18.8846], [-100, 40, 101, -30.4936, 14.2247]], 250: [[127, 37, 601, 137.6799, 31.9445], [78, 20, 501, 48.4683, -49.0516], [-60, -10, 201, -24.1257, -21.3863], [20, 0, 701, 8.9891, -32.625], [-100, 40, 101, -25.566, 14.2772]] }; let m = 0; for (const t in ref) for (const [a, b, p, c, d] of ref[t]) m = Math.max(m, L.angle(L.rot(L.pose(L.IX[p], +t), L.xyz(a, b)), L.xyz(c, d))); return m; });
  check(err < 0.05, `판 위치 오차 ${err}°`);
  await page.waitForTimeout(600); check(await get(() => __lab.S.play), '자동 재생');
  for (const t of [200, 110, 50]) { await get((t) => { __lab.setPlay(false); __lab.setT(t, false); }, t); await page.waitForTimeout(200); await shot(`t${t}`); }
  const c = await page.locator('#core').boundingBox(); await page.mouse.click(c.x + c.width - 9, c.y + 30); check(await get(() => __lab.S.t < 1 && document.querySelector('#when').textContent === '지금'), '시간 손잡이'); await page.waitForTimeout(200); await shot('now');
  await page.focus('#over'); await page.keyboard.press('ArrowLeft'); await get(() => { __lab.S.lon = 8; }); await page.waitForTimeout(100); const g = await get(() => __lab.G); await page.mouse.click(g.x + g.r * 0.25, g.y - g.r * 0.05); check(await get(() => __lab.S.pin.name === '내 핀' && __lab.S.pin.i === __lab.IX[701]), '핀 꽂기');
  // 땅을 잡고 밀면 그 땅이 지나온 길을 따라 시간이 흐르고, 인도가 아시아에 부딪힌다
  await get(() => { __lab.setT(70, false); __lab.S.lon = 78; __lab.S.lat = 5; }); await page.waitForTimeout(150); const way = await get(() => [70, 35].map((t) => __lab.scr(__lab.rot(__lab.pose(__lab.IX[501], t), __lab.xyz(79, 20)))));
  await page.mouse.move(way[0][0], way[0][1]); await page.mouse.down(); await page.mouse.move(way[1][0], way[1][1], { steps: 16 }); await page.waitForTimeout(120); check(await get(() => __lab.S.t > 22 && __lab.S.t < 49), '인도를 밀면 시간이 흐른다'); check(await get(() => __lab.wave.t < 2 && __lab.bits.length > 0), '부딪히는 순간'); await shot('collide'); await page.mouse.up(); check(await get(() => __lab.S.pin.name === '내 핀' && __lab.S.pin.i === __lab.IX[701]), '밀 때는 핀이 그대로다');
  await get(() => { __lab.setT(67, false); __lab.S.lon = -62; __lab.S.lat = 14; __lab.setPlay(true); }); await page.waitForFunction(() => __lab.boom.t > .6 && __lab.boom.t < 2, null, { timeout: 4000 }); await shot('impact'); await get(() => { __lab.setPlay(false); __lab.setT(0, false); });
  await page.click('#b-fossil'); await page.waitForTimeout(150); await shot('fossil'); await page.click('#b-fossil');
  // 맞추기: 조각을 실제로 끌어 놓는다
  await page.click('#b-puz'); await page.click('#b-hint'); await page.waitForTimeout(200); await shot('puzzle');
  for (let n = 0; n < 6; n++) {
    for (let k = 0; k < 5; k++) {
      const m = await get((n) => { const { S, scr, landAt, rot, P } = __lab, p = S.puz.list[n]; if (p.ok) return null; const ll = __lab.ll; const a = ll(p.u), b = ll(p.v); let mid = [p.u[0] + p.v[0], p.u[1] + p.v[1], p.u[2] + p.v[2]]; const q = __lab.angle(p.u, p.v) > 80 ? p.u : mid; const c = ll(q.map((x) => x / Math.hypot(...q))); S.lon = c[0]; S.lat = Math.max(-80, Math.min(80, c[1])); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r({ a: scr(p.u), b: scr(p.v) })))); }, n);
      if (!m) break; await page.mouse.move(m.a[0], m.a[1]); await page.mouse.down(); const f = m.b[2] < 0.15 ? 0.6 : 1; await page.mouse.move(m.a[0] + (m.b[0] - m.a[0]) * f * 0.5, m.a[1] + (m.b[1] - m.a[1]) * f * 0.5); await page.mouse.move(m.a[0] + (m.b[0] - m.a[0]) * f, m.a[1] + (m.b[1] - m.a[1]) * f); if (n === 1) await shot('hold'); await page.mouse.up(); await page.waitForTimeout(60);
    }
  }
  await page.waitForTimeout(3600); const left = await get(() => __lab.S.puz.list.filter((p) => !p.ok).map((p) => `${p.name} ${p.d?.toFixed(0)}`)); check(!left.length, `남은 조각 ${left}`); await get(() => { __lab.S.lon = 12; __lab.S.lat = -20; }); await page.waitForTimeout(150); await shot('pangaea');
  check(await get(() => WonderLab.load()['pangaea-drift'].best?.sec > 0), '기록'); await page.click('#b-play'); await page.waitForTimeout(300); check(await get(() => !__lab.S.puz && __lab.S.play && __lab.S.t < 200), '갈라 보기');
}
