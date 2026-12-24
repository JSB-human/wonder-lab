export async function play({ page, check, shot, mobile }) {
  const get = (f, a) => page.evaluate(f, a), { width: w, height: h } = page.viewportSize(), cx = w / 2, cy = h * (mobile ? .38 : .42);
  await page.waitForTimeout(1500);
  const s0 = await get(() => __lab.S.stir);
  await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 0; i < 6; i++) await page.mouse.move(cx + (i % 2 ? -90 : 90), cy - 30, { steps: 3 }); await shot('shake'); await page.mouse.up();
  check(await get(() => __lab.S.stir) > s0, '흔들면 물이 도는지');
  await get(() => { __lab.S.stir = 0; __lab.storm.left = 0; __lab.storm.after = 0; }); const s1 = await get(() => __lab.S.stir); await page.mouse.click(cx + 20, cy); await page.waitForTimeout(120); check(await get(() => __lab.S.stir) > s1 + .2, '유리를 두드리면 눈이 일어난다');
  await get(() => { __lab.kick(4, 4); __lab.kick(-4, 4); }); await page.waitForTimeout(1200); check(await get(() => __lab.storm.haze > .5), '세게 흔들면 눈보라가 친다'); await shot('storm');
  check(await page.waitForFunction(() => __lab.storm.n >= 6 && __lab.LIT.every((v) => v === 1), null, { timeout: 15000 }).then(() => true, () => false), '그친 뒤 창에 불이 모두 돌아온다'); await page.waitForTimeout(1200); await shot('after');
  await page.click('[data-s="spring"]'); await get(() => { __lab.hour = 10; }); await page.waitForTimeout(1300); await shot('spring');
  await page.click('[data-s="autumn"]'); await get(() => { __lab.hour = 17.6; }); await page.waitForTimeout(1300); await shot('autumn');
  await page.click('[data-s="summer"]'); await get(() => { __lab.hour = 14; }); await page.waitForTimeout(1800); await shot('summer');
  await page.click('[data-s="winter"]'); await page.locator('#hour').evaluate((e) => { e.value = 21; e.dispatchEvent(new Event('input')); });
  check((await page.textContent('#clock')).includes('밤 9시'), '시간 바꾸기');
  await get(() => { for (let i = 0; i < 700; i++) { __lab.S.stir = 0; __lab.frame(.05); } }); await page.waitForTimeout(700); await shot('settled');
  check(await get(() => __lab.S.cover > .8), '눈이 쌓이는지');
  await page.click('#b-text'); await page.fill('#msg', '우리 동네 겨울'); await page.keyboard.press('Enter'); await page.click('#b-wind'); await page.waitForTimeout(500);
  check(await get(() => __lab.S.msg === '우리 동네 겨울' && __lab.S.wind > 20 && JSON.parse(localStorage['wonderlab:snowglobe']).msg === '우리 동네 겨울'), '글귀 저장과 태엽');
}
