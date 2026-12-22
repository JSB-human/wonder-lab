export async function play({ page, check, mobile, shot }) {
  const o = await page.evaluate(() => { const f = (...a) => __lab.outcome(...a); return { a: [1, 2, 3, 4].map((k) => f(5, 0, k, 0)), x: f(5, 0, 1, 2), clay: f(5, 3, 1, 0) }; });
  check(JSON.stringify(o.a) === '[[0,1],[0,2],[0,3],[0,4]]', '든 만큼 튀지 않음 ' + JSON.stringify(o.a)); check(o.x[0] === 2 && o.x[1] === 1, '양쪽 놓기 ' + o.x); check(o.clay[1] >= 4, '찰흙 ' + o.clay);
  // 에너지: 스스로 늘어나지 않고 천천히 준다
  const e = await page.evaluate(() => { const L = __lab; L.stop(); L.lift(1, -0.6); const e0 = L.energy(); let mx = 0; for (let i = 0; i < 3840 * 4; i++) { L.sub(L.SUB); mx = Math.max(mx, L.energy()); } return [mx / e0, L.energy() / e0]; }); check(e[0] < 1.002 && e[1] > 0.5 && e[1] < 0.99, '에너지 ' + e);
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
