export async function play({ page, check, shot, mobile, base }) {
  page.setDefaultTimeout(4000); const get = (f, a) => page.evaluate(f, a), { width: w } = page.viewportSize();
  await page.waitForTimeout(800); await shot('demo');
  const n0 = await get(() => __lab.S.show.length), hor = await get(() => __lab.view.hor);
  await page.mouse.click(w * .5, hor * .35); check(await get((n) => __lab.S.show.length === n + 1, n0), '공연 중 쏘면 순서표에 적힘');
  await page.click('#b-play'); check(!await get(() => __lab.S.playing), '멈추기'); await page.click('#b-new'); await page.waitForTimeout(1500);
  for (const [i, id] of ['willow', 'palm', 'heart', 'word', 'fall'].entries()) { await page.click(`[data-shell="${id}"]`); await page.mouse.click(w * (mobile ? .5 : [.25, .75, .5, .5, .5][i]), hor * .32); await page.waitForTimeout(id === 'fall' ? 2500 : mobile ? 2700 : [2600, 2900, 2400, 2500][i]); await shot(id); }
  // 순서표에 놓기·옮기기·지우기·되돌리기
  const b = await page.locator('#track').boundingBox(); await page.mouse.click(b.x + b.width * .3, b.y + 22); await page.mouse.click(b.x + b.width * .6, b.y + 22); check(await get(() => __lab.S.show.length === 2), '순서표에 놓기');
  await page.mouse.move(b.x + b.width * .6, b.y + 22); await page.mouse.down(); await page.mouse.move(b.x + b.width * .8, b.y + 26, { steps: 4 }); await page.mouse.up(); check(await get(() => __lab.S.show[1].t > 22), '끌어 옮기기');
  await page.click('#b-del'); check(await get(() => __lab.S.show.length === 1), '빼기'); await page.click('#b-undo'); check(await get(() => __lab.S.show.length === 2), '되돌리기');
  await page.click('#b-finale'); check(await get(() => __lab.S.show.length === 16 || __lab.S.show.length === 17), '피날레'); await page.waitForTimeout(6300); await shot('finale');
  check(await get(() => { const h = __lab.encode(), d = __lab.decode(h); return d.length === __lab.S.show.length && d.every((e, i) => e.type === __lab.S.show[i].type && Math.abs(e.t - __lab.S.show[i].t) < .06); }), '링크 왕복');
}
