export async function play({ page, check, shot, mobile }) {
  await page.waitForFunction(() => window.__lab?.n > 0);
  await page.waitForTimeout(700); await shot('home');
  const done = async (k) => { await page.waitForFunction(() => __lab.phase === 'done', null, { timeout: 14000 }).catch(() => check(false, `${k}: 끝나지 않음`)); };
  // 빈 책상을 톡 눌러도 첫 도미노부터 넘어지고, 방이 어두워진다
  check(await page.evaluate(() => __lab.bells) === 1, '종이 없음'); const mid = await page.evaluate(() => __lab.scr(0, 0, 0)); await page.mouse.click(mid[0], mid[1]); check(await page.evaluate(() => __lab.phase) === 'run', '빈 곳을 눌러 넘어뜨리기'); await page.waitForTimeout(1500); check(await page.evaluate(() => __lab.dim) > 0.5, '어두워지지 않음'); await shot('run');
  await page.evaluate(() => __lab.setScale(1)); await done('소용돌이');
  const sp = await page.evaluate(() => ({ n: __lab.n, f: __lab.fallen, s: __lab.speed, t: __lab.time }));
  check(sp.f === sp.n, `소용돌이 ${sp.f}/${sp.n}`); check(sp.s > 30 && sp.s < 250, `속도 ${sp.s.toFixed(0)}cm/s`); console.log('  domino', JSON.stringify(sp));
  await page.waitForTimeout(900); check(await page.evaluate(() => __lab.show) > 0.2, '마무리 물결 없음'); await shot('done');
  await page.click('#b-push'); await page.waitForFunction(() => __lab.phase === 'ready'); check(await page.evaluate(() => __lab.fallen) === 0, '다시 세워지지 않음');
  // 가운데 도미노를 직접 누르면 양쪽으로 번져 모두 넘어진다
  await page.evaluate(() => { __lab.load('spiral'); }); await page.waitForTimeout(1600); const hit = await page.evaluate(() => { const d = __lab.doms()[60]; return __lab.scr(d.x, 1.6, d.z); }); await page.mouse.click(hit[0], hit[1]); await done('양쪽'); check(await page.evaluate(() => __lab.fallen === __lab.n), '양쪽으로 번지지 않음 ' + await page.evaluate(() => __lab.fallen));
  for (const k of mobile ? ['picture'] : ['tree', 'heart', 'picture']) {
    await page.evaluate((k) => __lab.load(k), k); await page.waitForTimeout(500); if (k !== 'heart') await shot(k + '0');
    await page.evaluate(() => __lab.push(0)); await done(k); const r = await page.evaluate(() => [__lab.fallen, __lab.n]); check(r[0] === r[1], `${k} ${r[0]}/${r[1]}`); await page.waitForTimeout(1000); await shot(k);
  }
  if (!mobile) {
    await page.click('#b-draw'); await page.waitForTimeout(900); await page.mouse.move(400, 300); await page.mouse.down(); for (let i = 1; i <= 20; i++) await page.mouse.move(400 + i * 22, 300 + Math.sin(i / 3) * 90); await page.mouse.up();
    check(await page.evaluate(() => __lab.n) > 12, '그린 도미노가 없음'); await shot('draw');
    await page.click('#b-more'); await page.waitForTimeout(100); await shot('more');
  }
}
