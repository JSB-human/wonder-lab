export async function play({ page, check, shot, mobile }) {
  const get = (f, a) => page.evaluate(f, a), { width: w, height: h } = page.viewportSize();
  await page.waitForTimeout(1600); await shot('today');
  check(await get(() => Math.abs(__lab.S.ms - Date.now()) < 6e4), '오늘로 도착');
  const m0 = await get(() => __lab.S.ms);
  await page.mouse.move(w * .7, h * .35); await page.mouse.down(); await page.mouse.move(w * .7 - 180, h * .35, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1200);
  check((await get(() => __lab.S.ms)) - m0 > 864e5, '끌어서 날짜 이동');
  await page.click('#b-full'); await page.waitForTimeout(3200);
  check(await get(() => __lab.view.lit > .985 && document.querySelector('#name').textContent === '보름달'), '다음 보름'); await shot('full');
  await page.click('#b-map'); await page.waitForTimeout(700); await shot('names'); await page.click('#b-map'); await page.waitForTimeout(2300); await shot('rabbit'); await page.click('#b-map');
  await page.click('#b-birth'); await page.fill('#b-date', '1995-03-08'); await page.click('#b-go'); await page.waitForTimeout(4300);
  check((await page.textContent('#date-t')).startsWith('1995년 3월 8일'), '그날로 이동'); await shot('birth');
  // 물때: 조금보다 사리의 조차가 커야 한다
  const [sp, ne] = await get(() => { let a = 0, b = 9; for (let i = 0; i < 30; i++) { const x = __lab.info(Date.now() + i * 864e5).amp; a = Math.max(a, x); b = Math.min(b, x); } return [a, b]; });
  check(sp > 3.8 && ne < 1.9, `사리/조금 폭 ${sp} ${ne}`);
  await get(() => __lab.go(Date.UTC(2026, 11, 14, 12), true)); await page.waitForTimeout(600); await shot('crescent');
  await page.click('#b-ecl'); await page.waitForTimeout(2200); await get(() => { __lab.S.to = null; __lab.S.ecl.wait = false; __lab.S.ms = __lab.S.ecl.t; }); await page.waitForTimeout(400); await shot('eclipse');
  check((await page.textContent('#name')) === '붉은 달', '개기월식'); await page.click('#b-today'); await page.waitForTimeout(400);
}
