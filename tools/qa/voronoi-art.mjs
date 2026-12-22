export async function play({ page, check, shot }) {
  const get = (f, a) => page.evaluate(f, a); page.setDefaultTimeout(4000); await page.waitForTimeout(3500); await shot('rose');
  const at = (x, y) => get(([x, y]) => __lab.toScreen(x, y), [x, y]), [a, b] = await at(0, .77), n = await get(() => __lab.S.seeds.length), p0 = await get(() => __lab.pack());
  await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move(a + 30, b + 26, { steps: 5 }); await page.mouse.up(); check(await get((p) => __lab.pack() !== p, p0), '조각 옮기기'); await page.click('#b-undo'); check(await get((p) => __lab.pack() === p, p0), '되돌리기');
  await page.click('[data-tool=split]'); await page.mouse.click(a, b); check(await get((n) => __lab.S.seeds.length === n + 1, n), '쪼개기'); await page.click('[data-tool=join]'); await page.mouse.click(a, b); check(await get((n) => __lab.S.seeds.length === n, n), '합치기');
  await page.click('#glass button:nth-child(4)'); await page.mouse.click(a, b + 60); check(await get(() => __lab.S.seeds.some((s) => s.hue === 3)), '색 바꾸기');
  const h = await get(() => { __lab.S.to = null; return __lab.S.hour; }); await page.mouse.move(a, 12); await page.evaluate(() => {}); const fy = await get(() => __lab.V.hor + __lab.V.hc * __lab.V.S + 14); await page.mouse.move(a, fy); await page.mouse.down(); await page.mouse.move(a + 90, fy, { steps: 4 }); await page.mouse.up(); check(await get((h) => Math.abs(__lab.S.hour - h) > .3, h), '바닥을 끌어 해 옮기기');
  for (const [i, t, k] of [[1, 9, 'sunflower'], [2, 13.5, 'fish'], [3, 16.8, 'mountain'], [4, 11.5, 'patch']]) { await get(([i, t]) => { __lab.setDesign(i); __lab.S.hour = t; __lab.S.sel = -1; }, [i, t]); await page.waitForTimeout(1400); await shot(k); }
  check(await get(() => { const u = __lab.unpack(__lab.pack()); return u.length === __lab.S.seeds.length && Math.abs(u[5].x - __lab.S.seeds[5].x) < .01; }), '링크 왕복');
}
