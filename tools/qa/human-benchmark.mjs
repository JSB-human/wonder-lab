export async function play({ page, check, mobile, shot }) {
  const s = () => page.evaluate(() => window.__lab.s);
  const phase = (p) => page.waitForFunction((x) => window.__lab.s.phase === x, p);
  const tap = () => (mobile ? page.touchscreen.tap(195, 420) : page.mouse.click(640, 400));
  await page.evaluate(() => { window.__lab.fast = true; });
  await tap(); await tap(); check((await s()).phase === 'between', '부정 출발');
  for (let i = 0; i < 3; i++) { await tap(); await phase('go'); if (!i) await shot('go'); await page.waitForTimeout(140); await tap(); if (i < 2) await phase('between'); }
  await phase('done'); check((await s()).today.rx >= 100, '반응속도 기록');
  await page.click('.acts .k-btn--go');
  for (let i = 0; i < 5; i++) await page.click(`.bag:nth-child(${(await s()).odd + 1})`);
  check((await s()).lvl === 6, '색 단계 상승'); await page.waitForTimeout(500); await shot('col');
  await page.click(`.bag:nth-child(${(await s()).odd ? 1 : 2})`); check((await s()).today.col === 5, '색 기록');
  await page.click('.acts .k-btn--go'); await tap(); await page.waitForTimeout(700); await shot('clk'); await page.waitForTimeout(1300); await shot('cap'); await tap();
  check((await s()).today.clk > 1, '5초 기록');
  await page.click('.acts .k-btn--go'); await page.waitForTimeout(150); await shot('chp');
  for (let n = 1; n <= 4; n++) { await page.click(`.stone[data-n="${n}"]`); if (n === 2) await shot('chp2'); }
  await page.waitForFunction(() => window.__lab.s.count === 5 && window.__lab.s.next === 1); await page.waitForTimeout(80);
  await page.click('.stone[data-n="3"]'); check((await s()).today.chp === 4, '기억 기록');
  await page.click('.acts .k-btn--go');
  const end = Date.now() + 5200; let i = 0; while (Date.now() < end) { await tap(); if (++i === 25) await shot('gourd'); await page.waitForTimeout(40); }
  await page.waitForTimeout(500); await shot('burst'); await phase('done');
  check((await s()).today.cps > 2, '연타 기록');
  await page.click('.acts .k-btn--go'); await page.waitForTimeout(1200);
  check(await page.isVisible('#stamp'), '완주 도장');
  const b = await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['human-benchmark'].bests);
  check(['rx', 'col', 'clk', 'chp', 'cps'].every((k) => typeof b[k] === 'number'), '저장된 bests');
  await shot('card');
  await page.click('#again'); check((await s()).ev === 'rx' && !(await s()).today.rx, '다시 시작');
}
