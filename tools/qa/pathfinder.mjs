export async function play({ page, check, shot }) {
  const s = () => page.evaluate(() => window.__lab.s), done = () => page.waitForFunction(() => window.__lab.s.done, null, { timeout: 14000 });
  await page.waitForTimeout(700); await shot('mid'); await done(); await page.waitForTimeout(200); await shot('done');
  let r = (await s()).runs; check(Math.abs(r[1].cost - r[2].cost) < 1e-6, 'A*와 다익스트라 비용 같음'); check(r[2].n <= r[1].n && r[0].cost >= r[1].cost - 1e-6 && r[3].cost >= r[1].cost - 1e-6, '비교 성립');
  await page.click('[data-v=walk]'); await page.waitForTimeout(150);
  const p = await page.evaluate(() => { const b = window.__lab.box(), { C } = window.__lab.s; return window.__lab.best().map((i) => [b.x + ((i % C) + 0.5) * b.u, b.y + (Math.floor(i / C) + 0.5) * b.u]); });
  await page.mouse.move(...p[0]); await page.mouse.down(); for (const [i, q] of p.entries()) { await page.mouse.move(...q); if (i === p.length >> 1) await shot('walk'); } await page.mouse.up(); await page.waitForTimeout(500);
  const w = (await s()).walked; check(w && w.pct === 100, `직접 걷기 도착 ${JSON.stringify(w)}`); await shot('walked');
  await page.click('[data-v=edit]'); const n = (await s()).rocks, b = await page.evaluate(() => ({ ...window.__lab.box(), ...window.__lab.s }));
  await page.mouse.move(b.x + b.u * 6.5, b.y + b.u * 4.5); await page.mouse.down(); await page.mouse.move(b.x + b.u * 6.5, b.y + b.u * 20.5, { steps: 4 }); await page.mouse.up(); check((await s()).rocks > n, '절벽 그리기'); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '고치기 화면 가로 넘침'); await shot('edit');
  await page.getByRole('button', { name: '미로' }).click(); await page.getByRole('button', { name: '이 지도로 경주' }).click(); await page.waitForTimeout(1500); await shot('maze'); r = (await s()).runs; check(r[1].found && Math.abs(r[1].cost - r[2].cost) < 1e-6, '미로에서도 최단');
}
