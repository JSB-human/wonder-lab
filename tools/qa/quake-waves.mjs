export async function play({ page, check, mobile, shot }) {
  const get = (f, a) => page.evaluate(f, a);
  // 거리 식: 진짜 S-P 시간을 넣으면 진짜 거리가 나와야 한다
  check(await get(() => __lab.Q.st.every((s) => Math.abs((s.ts - s.tp) * __lab.K - s.d) < 1e-6)), '거리 식');
  await page.waitForFunction(() => __lab.Q.rec >= __lab.Q.dur, null, { timeout: 12000 }); await shot('recorded');
  const click = async (i, k) => { const b = await page.locator('#strips canvas').nth(i).boundingBox(); const x = await get(([i, k]) => __lab.xAt(__lab.strips[i], __lab.Q.st[i][k]), [i, k]); if (mobile) await page.touchscreen.tap(b.x + x, b.y + b.height / 2); else await page.mouse.click(b.x + x, b.y + b.height / 2); };
  const solve = async (first) => {
    for (let i = 0; i < 3; i++) { await click(i, 'tp'); await click(i, 'ts'); }
    if (first) { const b = await page.locator('#strips canvas').nth(1).boundingBox(), x = await get(() => __lab.xAt(__lab.strips[1], __lab.Q.st[1].ts)); await page.mouse.move(b.x + x, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + x + 2, b.y + 22); await shot('loupe'); await page.mouse.up(); }
    const p = await get(() => [__lab.X(__lab.Q.e[0]), __lab.Y(__lab.Q.e[1])]), m = await page.locator('#map').boundingBox(); await page.mouse.click(m.x + p[0], m.y + p[1]); await page.waitForTimeout(500);
  };
  await solve(true); check(await get(() => __lab.Q.st.every((s) => Math.abs((s.S - s.P) * __lab.K - s.d) < 9)), '짚은 거리'); await shot('circles');
  await page.click('#b-go'); await page.waitForTimeout(1800); await shot('wave'); await page.waitForFunction(() => __lab.Q.phase === 'done', null, { timeout: 20000 }); await shot('reveal'); check(await get(() => __lab.game.errs[0] < 4), '진앙 오차');
  for (let n = 1; n < 5; n++) { await page.click('#b-go'); await get(() => { __lab.Q.rec = __lab.Q.dur; }); await solve(); await page.click('#b-go'); await get(() => { __lab.Q.wave = 200; }); await page.waitForFunction(() => __lab.Q.phase === 'done'); if (n === 4) await shot('gyeongju'); }
  await page.click('#b-go'); await page.waitForTimeout(300); await shot('report'); check(await page.isVisible('#report'), '보고서'); check(await get(() => WonderLab.load()['quake-waves'].best.km < 4), '기록');
  await page.click('#b-again'); check(await get(() => __lab.game.n === 0 && __lab.game.errs.length === 0), '다시 시작');
}
