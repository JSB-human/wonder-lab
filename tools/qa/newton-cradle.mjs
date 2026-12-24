export async function play({ page, check, mobile, shot }) {
  const o = await page.evaluate(() => { const f = (...a) => __lab.outcome(...a); return { a: [1, 2, 3, 4].map((k) => f(5, 0, k, 0)), x: f(5, 0, 1, 2), clay: f(5, 3, 1, 0) }; });
  check(JSON.stringify(o.a) === '[[0,1],[0,2],[0,3],[0,4]]', '든 만큼 튀지 않음 ' + JSON.stringify(o.a)); check(o.x[0] === 2 && o.x[1] === 1, '양쪽 놓기 ' + o.x); check(o.clay[1] >= 4, '찰흙 ' + o.clay);
  // 에너지: 스스로 늘어나지 않고 천천히 준다
  const e = await page.evaluate(() => { const L = __lab; L.stop(); L.lift(1, -0.6); const e0 = L.energy(); let mx = 0; for (let i = 0; i < 3840 * 4; i++) { L.sub(L.SUB); mx = Math.max(mx, L.energy()); } return [mx / e0, L.energy() / e0]; }); check(e[0] < 1.002 && e[1] > 0.5 && e[1] < 0.99, '에너지 ' + e);
  // 두 번째 구슬을 톡 누르면 바깥 둘이 함께 들렸다가, 부딪히는 순간 느려지고 빛이 반대쪽 끝까지 간다
  await page.evaluate(() => __lab.stop()); await page.waitForTimeout(60); const b1 = await page.evaluate(() => __lab.pos(1)); await page.mouse.click(b1.x, b1.y); await page.waitForTimeout(330); check(await page.evaluate(() => __lab.auto && __lab.th[0] < -0.3 && __lab.th[1] < -0.3 && Math.abs(__lab.th[2]) < 0.05), '톡 눌러 두 개 들기 ' + await page.evaluate(() => __lab.th.join()));
  await page.waitForFunction(() => __lab.slowmo > 0 && __lab.flash.w > 0.05, null, { timeout: 8000, polling: 16 }).catch(() => check(false, '부딪히는 순간 연출')); await shot('hit'); await page.waitForFunction(() => __lab.th.filter((a) => a > 0.25).length === 2 && Math.abs(__lab.th[2]) < 0.1, null, { timeout: 6000, polling: 16 }).catch(() => check(false, '반대쪽 두 개'));
  // 빈 곳을 눌러도 하나가 들린다
  await page.evaluate(() => __lab.stop()); await page.mouse.click(mobile ? 40 : 420, mobile ? 300 : 200); await page.waitForTimeout(60); check(await page.evaluate(() => __lab.auto), '빈 곳 톡'); await page.waitForTimeout(700);
  // 손으로 들어 놓기
  await page.evaluate(() => __lab.stop()); await page.waitForTimeout(100); const p = await page.evaluate(() => [__lab.pos(4), __lab.pos(3)]), d = mobile ? 60 : 190;
  await page.mouse.move(p[1].x, p[1].y); await page.mouse.down(); await page.mouse.move(p[1].x + d * 0.5, p[1].y - d * 0.1, { steps: 5 }); await page.mouse.move(p[1].x + d, p[1].y - d * 0.35, { steps: 5 }); await page.waitForTimeout(300);
  const h = await page.evaluate(() => [__lab.held, ...__lab.th]); check(h[0] === 3 && h[4] > 0.25 && h[5] >= h[4] - 0.02 && Math.abs(h[3]) < 0.02, '두 개 들기 ' + h); await shot('hold');
  await page.mouse.up(); await page.waitForTimeout(700); check(await page.evaluate(() => __lab.hits > 0), '부딪힘 없음');
  await page.click('#mat button:nth-child(2)'); await page.waitForTimeout(200); await shot('glass');
  // 맞혀 보기 다섯 문제
  await page.click('#b-quiz'); for (const [i, a] of ['1개', '2개, 같은 빠르기로', '3개가 튄다', '왼쪽 2 · 오른쪽 1', '모두 함께 조금 움직인다'].entries()) { await page.click(`#q-a button:text-is("${a}")`); if (i === 1) { await page.waitForTimeout(500); await shot('quiz'); } await page.waitForSelector('#q-a .go'); if (i === 3) await shot('answer'); await page.click('#q-a .go'); }
  check(await page.evaluate(() => __lab.quiz.score === 5 && WonderLab.load()['newton-cradle'].best.score === 5), '맞혀 보기 채점'); await page.click('#q-a .go');
}
