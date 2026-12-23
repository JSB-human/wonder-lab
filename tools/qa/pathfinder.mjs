export async function play({ page, check, shot, mobile }) {
  const s = () => page.evaluate(() => window.__lab.s), done = () => page.waitForFunction(() => window.__lab.s.done, null, { timeout: 14000 });
  await page.waitForTimeout(700); await shot('mid'); await done(); await page.waitForTimeout(200); await shot('done');
  // 지도를 누르면 깃발이 옮겨 가고 다시 찾는다. 끌면 길이 바로바로 바뀐다
  { const c = await page.evaluate(() => { const r = document.querySelector('.pane.is-on canvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), at = (a, b) => [c[0] + c[2] * a, c[1] + c[3] * b], g0 = (await s()).G; await page.mouse.click(...at(.5, .5)); const a = await s(); check(a.G !== g0 && !a.done, '누른 곳으로 깃발'); await shot('plant');
    await page.mouse.move(...at(.6, .6)); await page.mouse.down(); await page.mouse.move(...at(.75, .4), { steps: 5 }); const b = await s(); check(b.live && b.G !== a.G, '끄는 동안 길이 따라옴'); await shot('live'); await page.mouse.up(); check(!(await s()).live, '떼면 다시 경주'); await done();
    const v = await page.evaluate(() => window.__lab.solve('dij').cost); check((await s()).runs[1].cost === v, '깃발을 옮긴 뒤에도 가장 싼 길'); }
  if (mobile) { await page.locator('.chip').nth(2).tap(); await page.waitForTimeout(900); check(await page.locator('.chip').nth(2).getAttribute('aria-pressed') === 'true' && await page.locator('.pane.is-on').count() === 1, '방법 고르기'); await shot('astar'); await done(); }
  let r = (await s()).runs; check(Math.abs(r[1].cost - r[2].cost) < 1e-6, 'A*와 다익스트라 비용 같음'); check(r[2].n <= r[1].n && r[0].cost >= r[1].cost - 1e-6 && r[3].cost >= r[1].cost - 1e-6, '비교 성립');
  await page.click('[data-v=walk]'); await page.waitForTimeout(150);
  const p = await page.evaluate(() => { const b = window.__lab.box(), { C } = window.__lab.s; return window.__lab.best().map((i) => [b.x + ((i % C) + 0.5) * b.u, b.y + (Math.floor(i / C) + 0.5) * b.u]); });
  await page.mouse.move(...p[0]); await page.mouse.down(); for (const [i, q] of p.entries()) { await page.mouse.move(...q); if (i === p.length >> 1) await shot('walk'); } await page.mouse.up(); await page.waitForTimeout(500);
  const w = (await s()).walked; check(w && w.pct === 100, `직접 걷기 도착 ${JSON.stringify(w)}`); await shot('walked');
  await page.click('[data-v=edit]'); const n = (await s()).rocks, b = await page.evaluate(() => ({ ...window.__lab.box(), ...window.__lab.s }));
  await page.mouse.move(b.x + b.u * 6.5, b.y + b.u * 4.5); await page.mouse.down(); await page.mouse.move(b.x + b.u * 6.5, b.y + b.u * 20.5, { steps: 4 }); await page.mouse.up(); check((await s()).rocks > n, '절벽 그리기'); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '고치기 화면 가로 넘침'); await shot('edit');
  await page.getByRole('button', { name: '미로' }).click(); await page.getByRole('button', { name: '이 지도로 경주' }).click(); await page.waitForTimeout(1500); await shot('maze'); r = (await s()).runs; check(r[1].found && Math.abs(r[1].cost - r[2].cost) < 1e-6, '미로에서도 최단');
}
