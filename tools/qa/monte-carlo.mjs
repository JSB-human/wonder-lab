export async function play({ page, check, shot }) {
  const get = (f, a) => page.evaluate(f, a), idle = () => page.waitForFunction(() => !__lab.busy, null, { timeout: 15000 });
  check(await get(() => __lab.S.n === 260), '첫 화면에 곡식');
  await page.click('#sow button:nth-child(1)'); await page.waitForTimeout(250); await shot('fall'); await idle(); await page.click('#cloth'); await idle(); check(await get(() => __lab.S.n === 370), '누르면 뿌리기');
  for (let i = 0; i < 3; i++) { await page.click('#sow button:nth-child(3)'); await idle(); }
  const c = await get(() => ({ n: __lab.S.n, est: 4 * __lab.S.hit / __lab.S.n, s: __lab.sigma(__lab.S.n) })); console.log('  circle', JSON.stringify(c)); check(c.n === 30370 && Math.abs(c.est - Math.PI) < 4.5 * c.s, '원주율');
  await page.click('#b-many'); await idle(); const r = await get(() => ({ rms: __lab.S.rms, th: [__lab.sigma(1000), __lab.sigma(100000)] })); console.log('  20runs', JSON.stringify(r)); check(r.rms.every((v, i) => v / r.th[i] > 0.4 && v / r.th[i] < 1.8), '되풀이 오차가 1/√N'); await page.waitForTimeout(150); await shot('many');
  await page.click('#modes button:nth-child(2)'); for (const i of [2, 1]) { await page.click(`#sow button:nth-child(${i})`); await idle(); } await page.waitForTimeout(100); await shot('needle'); await page.click('#sow button:nth-child(3)'); await idle(); const b = await get(() => ({ e: 2 * __lab.S.n / __lab.S.hit, s: __lab.sigma(__lab.S.n) })); check(Math.abs(b.e - Math.PI) < 4.5 * b.s, `뷔퐁 ${b.e}`);
  await page.click('#modes button:nth-child(3)'); for (let i = 0; i < 5; i++) { const t = await get(() => __lab.blob.area); check(t > 5 && t < 80, `넓이 ${t}`); await page.locator('#r-g').fill(String(Math.round(t))); if (i === 1) { await page.waitForTimeout(500); await shot('guess'); } await page.click('#sow button:nth-child(1)'); await page.waitForFunction(() => __lab.S.phase === 'done'); if (i < 4) await page.click('#sow button:nth-child(1)'); }
  await page.waitForTimeout(100); await shot('field'); check(await get(() => WonderLab.load()['monte-carlo'].best?.pt < 0.6), '기록');
}
