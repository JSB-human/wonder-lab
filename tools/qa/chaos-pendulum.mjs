export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state);
  await page.waitForTimeout(2500); await shot('before');
  for (let i = 0; i < 24 && !(await S()).splitAt; i++) await page.waitForTimeout(500);
  let s = await S(); check(s.splitAt > 1, `갈라지지 않음 ${JSON.stringify(s)}`); check(s.err < 1e-4, `에너지 오차 ${s.err}`);
  await page.waitForTimeout(1500); await shot('split');
  console.log('split', s.splitAt.toFixed(2), 'err', s.err.toExponential(1), JSON.stringify(await page.evaluate(() => [1, .01, 1e-4, 1e-6].map((d) => +__lab.splitTime(__lab.pose.a1, __lab.pose.a2, d, 9.81).toFixed(1)))));
  // 잡아 놓기
  const p = s.paper; await page.mouse.move(p.x + p.s * .5, p.y + p.s * .8); await page.mouse.down(); await page.mouse.move(p.x + p.s * .85, p.y + p.s * .35, { steps: 6 }); await shot('hold'); s = await S(); check(s.held, '잡히지 않음'); await page.mouse.up(); await page.waitForTimeout(300);
  s = await S(); check(!s.held && s.simT > .1 && s.simT < 2, '놓은 뒤 다시 시작하지 않음');
  await page.click('#b-set'); await page.click('[data-key="n"] [data-v="30"]'); await shot('set'); await page.click('#set-x'); s = await S(); check(s.N === 30, '개수');
  await page.click('#b-diff'); await page.waitForTimeout(900); await shot('diff'); await page.click('#d-x');
  await page.click('#b-map'); await page.waitForTimeout(2200); await shot('map'); await page.click('#m-in'); await page.waitForTimeout(1200); await shot('zoom'); await page.click('#m-go');
  await page.waitForTimeout(2500); await page.click('#b-print'); await page.waitForTimeout(3800); await shot('print'); await page.click('#p-x');
}
