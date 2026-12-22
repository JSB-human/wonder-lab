export async function play({ page, check, shot }) {
  await page.waitForTimeout(1800); await shot('home');
  // 검산: 2020-12-21 목성·토성 대근접. 지구에서 본 황경 차가 0.3도 안쪽이어야 한다
  const sep = await page.evaluate(() => { const d = (Date.UTC(2020, 11, 21, 18) - Date.UTC(2000, 0, 1, 12)) / 864e5, e = __lab.posOf(2, d), l = (i) => { const p = __lab.posOf(i, d); return Math.atan2(p[1] - e[1], p[0] - e[0]) * 57.29578; }; return Math.abs(l(4) - l(5)); });
  check(sep < 0.3, `목성·토성 대근접 각도 ${sep.toFixed(2)}도`);
  // 화성 충: 2025-01-16. 태양 반대편(180도)과 3도 안쪽
  const opp = await page.evaluate(() => { const d = (Date.UTC(2025, 0, 16) - Date.UTC(2000, 0, 1, 12)) / 864e5, e = __lab.posOf(2, d), m = __lab.posOf(3, d); let x = Math.abs(Math.atan2(m[1] - e[1], m[0] - e[0]) - Math.atan2(-e[1], -e[0])) * 57.29578; return Math.abs(x > 180 ? 360 - x : x); });
  check(opp > 177, `화성 충 각도 ${opp.toFixed(1)}도`);
  for (const i of [2, 5, 4]) { await page.evaluate((k) => __lab.select(k), i); await page.waitForTimeout(2100); await shot('p' + i); }
  check(await page.locator('#i-name').textContent() === '목성', '목성 정보가 열리지 않음');
  await page.click('#b-close'); await page.waitForTimeout(1900);
  check(await page.evaluate(() => __lab.sel) === -1, '전체 보기로 돌아가지 않음');
  await page.click('#b-real'); await page.waitForTimeout(2600); await shot('real');
  check(await page.evaluate(() => __lab.real) > 0.98, '실제 비율로 바뀌지 않음');
  await page.click('#b-birth'); await page.fill('#birth-in', '1990-05-05'); await page.click('button[value=go]'); await page.waitForTimeout(300);
  check((await page.locator('#date').textContent()).includes('1990년 5월 5일'), '생일 날짜로 가지 않음: ' + await page.locator('#date').textContent());
}
