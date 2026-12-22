export async function play({ page, check, mobile, shot }) {
  const ev = (f, a) => page.evaluate(f, a);
  check(await ev(() => { const p = __lab.makePlan(); return p.length === 39 && [0, 1, 2].every((w) => new Set(p.filter((q) => q.w === w).map((q) => q.b)).size === 13); }), '배 열두 척과 빈 차례');
  await page.click('#b-go'); await ev(() => { __lab.S.speed = 6; __lab.S.wait = .3; });
  const pts = await ev(() => __lab.P.map((p) => [p.x, p.y])), { width: w, height: h } = page.viewportSize(); check(pts.every(([x, y]) => x > 20 && x < w - 20 && y > 40 && y < h - 66), '배가 화면 안에');
  const lens = []; for (let i = 0; i < 39; i++) {
    if (i === 2) { await page.waitForFunction(() => __lab.S.phase === 'flash'); await shot('flash'); }
    await page.waitForFunction((k) => __lab.S.phase === 'ask' && __lab.S.i === k, i, { polling: 20 }); const b = await ev(() => __lab.S.plan[__lab.S.i].b);
    const miss = i % 9 === 4 && b >= 0; if (b < 0 || miss) await page.click('#b-none'); else if (mobile) await page.touchscreen.tap(...pts[b]); else if (i < 4) { await page.locator('#boats button').nth(b).focus(); await page.keyboard.press('Enter'); } else await page.mouse.click(...pts[b]); if (miss) lens.push(i);
  }
  await page.waitForSelector('#res:not([hidden])'); await page.waitForTimeout(900); await shot('result'); const r = await ev(() => __lab.S.sum); check(r.total === 36 && r.seen === 36 - lens.length && r.empty === 0, `집계 ${r.seen}/${r.total}`);
  check(await ev(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['peripheral-test'].best?.seen > 25), '기록');
  await page.click('#b-back'); await page.click('#b-blind'); await page.waitForTimeout(250); await shot('blind'); await page.click('#bl-go'); await ev(() => { __lab.S.speed = 8; });
  await page.waitForFunction(() => __lab.S.bl.a > 12.5); await page.click('#bl-mark'); await page.waitForFunction(() => __lab.S.bl.a > 17); await page.click('#bl-mark'); const b = await ev(() => __lab.S.bl); check(b.done && b.out > 12 && b.back > b.out && b.back < 22, `맹점 ${b.out} ${b.back}`); await page.waitForTimeout(200); await shot('blind-end'); await page.click('#b-quit');
}
