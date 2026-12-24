export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => ({ ...__lab.state, c: __lab.count }));
  await page.waitForTimeout(5500); await shot('volcano');
  let s = await S();
  check(s.found.includes('boil') || s.c.STEAM > 0, '화산섬에서 증기가 나지 않음');
  // 금붕어가 깃들고, 화구에 화약을 부으면 크게 분화한 뒤 비와 무지개가 온다
  check(s.fish > 0, '금붕어'); const T = s.tank; await page.evaluate(() => { document.querySelector('#scenes [data-scene="island"]').click(); }); await page.click('[data-el="5"]');
  await page.mouse.move(T.x + T.w * .56, T.y + T.h * .14); await page.mouse.down(); await page.waitForFunction(() => __lab.state.show >= 0, null, { timeout: 9000 }); await page.waitForTimeout(500); check(await page.isVisible('#tilt'), '기울인 병'); await page.mouse.up(); await page.waitForTimeout(900); await shot('erupt'); await page.waitForFunction(() => __lab.state.bow > .6, null, { timeout: 12000 }); await shot('rainbow'); await page.evaluate(() => { document.querySelector('#b-clear').click(); });
  // 실제 손으로 붓기
  await page.click('#b-clear'); await page.click('[data-el="1"]');
  const t = s.tank, X = (a) => t.x + t.w * a, Y = (a) => t.y + t.h * a;
  await page.mouse.move(X(.3), Y(.3)); await page.mouse.down(); await page.mouse.move(X(.6), Y(.3), { steps: 12 }); await page.waitForTimeout(400); await page.mouse.up();
  s = await S(); check(s.c.SAND > 60, `모래가 안 부어짐 ${s.c.SAND}`);
  // 물 끓여 비
  await page.evaluate(() => { const L = __lab, E = L.EL; L.wipe(); L.box(.2, .9, .8, 1, E.LAVA); L.box(.2, .87, .8, .9, E.IRON); L.box(.2, .75, .8, .87, E.WATER); L.box(.18, .7, .2, 1, E.STONE); L.box(.8, .7, .82, 1, E.STONE); L.fast(420); }); await shot('boil'); await page.evaluate(() => __lab.fast(1000));
  await shot('rain'); s = await S();
  check(s.found.includes('rain'), `비가 안 내림 ${JSON.stringify(s.c)}`); check(s.questAt >= 1, '과제 1이 안 끝남');
  await page.click('#b-more'); await page.click('#b-night'); await page.evaluate(() => __lab.scene('island')); await page.waitForTimeout(1600); await shot('night'); await page.click('#b-night'); await page.click('#b-more');
  // 번개 유리, 전선 화약, 수소
  await page.evaluate(() => { const L = __lab, E = L.EL; L.wipe(); L.box(0, .7, 1, 1, E.SAND); for (let k = 0; k < 6; k++) L.zapAt(.2 + k * .1, .1); L.fast(400); });
  s = await S(); check(s.c.GLASS > 20, `섬전암 유리 ${s.c.GLASS}`);
  await page.evaluate(() => { __lab.scene('powder'); __lab.zapAt(.04, .1); }); await page.waitForTimeout(mobile ? 800 : 1700); await shot('boom'); await page.waitForTimeout(1200);
  s = await S(); check(s.found.includes('wire') && s.found.includes('boom'), `전선 화약 ${s.found}`);
  await page.evaluate(() => { const L = __lab, E = L.EL; L.scene('garden'); L.fast(700); }); s = await S();
  check(s.found.includes('bloom'), `꽃이 안 핌 ${JSON.stringify(s.c)}`); await shot('garden');
  await page.evaluate(() => { __lab.scene('lab'); __lab.fast(200); }); await shot('lab'); s = await S();
  check(s.found.includes('hydro') && s.found.includes('jar'), `산 반응 ${s.found}`);
  await page.click('#b-book'); await page.waitForTimeout(200); await shot('book'); await page.click('#book-x');
  console.log(mobile ? 'm' : 'pc', s.W, s.H, 'step', s.stepMs.toFixed(2), 'found', s.found.length);
}
