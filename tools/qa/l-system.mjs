export async function play({ page, check, shot, mobile }) {
  const get = (f, a) => page.evaluate(f, a); page.setDefaultTimeout(4000);
  await page.waitForFunction(() => __lab.S.intro === 0); await page.waitForTimeout(1900); await shot('plum');
  const pt = await get(() => { const t = __lab.tree, n = t.nodes.filter((n) => n.depth > 2 && n.kids.length).sort((a, b) => b.r - a.r).find((n) => { const [x, y] = __lab.screen(n); return __lab.pick(x, y, 10) === n; }); return { p: __lab.screen(n), n: t.nodes.length }; });
  await page.mouse.move(...pt.p); await page.waitForTimeout(150); await shot('hover'); await page.mouse.click(...pt.p); check(await get((n) => __lab.tree.nodes.length < n, pt.n), '가지치기');
  await page.click('#b-undo'); check(await get((n) => __lab.tree.nodes.length === n, pt.n), '되돌리기');
  await page.waitForTimeout(250); const b = await get(() => { const n = __lab.tree.nodes.filter((n) => n.depth > 1 && n.kids.length).find((n) => { const [x, y] = __lab.screen(n); return __lab.pick(x, y, 10) === n; }); return __lab.screen(n, .6); }); await page.mouse.move(...b); await page.mouse.down(); await page.mouse.move(b[0] + 40, b[1] + 12, { steps: 5 }); await page.mouse.up(); check(await get(() => __lab.tree.ops.at(-1)?.k === 'b'), '끌어 휘기');
  const y = await get(() => __lab.tree.year); await page.click('#b-next'); await page.waitForFunction((y) => __lab.tree.year === y + 1 && !__lab.S.skip, y, { timeout: 6000 }); check(true, '다음 봄');
  check(await get(() => { const h = __lab.encode(), a = JSON.stringify(__lab.tree.nodes.map((n) => n.id).sort()); __lab.decode(h); return a === JSON.stringify(__lab.tree.nodes.map((n) => n.id).sort()); }), '링크로 같은 나무');
  for (const [sp, s, n] of [['maple', 2.4, 'maple'], ['pine', 3.5, 'pine'], ['willow', 1.2, 'willow']]) await get(([sp, s]) => { const L = __lab; L.S.par = { ang: 1, len: 1 }; L.decode(`#1.${sp}.${(777).toString(36)}.9.100.100.${s * 100}..`); }, [sp, s]).then(() => page.waitForTimeout(1000)).then(() => shot(n));
  await page.click('#b-seal'); await page.fill('#seal-in', '실험실'); await page.keyboard.press('Enter'); await page.waitForTimeout(500); check(await get(() => document.querySelector('#seal').classList.contains('on')), '낙관'); await page.click('#b-trait'); await page.waitForTimeout(100); await shot('seal');
}
