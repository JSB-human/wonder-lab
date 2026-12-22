export async function play({ page, check, shot }) {
  const get = (f, a) => page.evaluate(f, a);
  await page.waitForTimeout(1900);
  const city = await get(() => __lab.S.count);
  await shot('city');
  await page.locator('#dark').evaluate((e) => { e.value = 1; e.dispatchEvent(new Event('input')); });
  await page.waitForTimeout(1300);
  const mt = await get(() => __lab.S.count);
  check(city < 200 && mt > 1500, `불을 끄면 별이 늘어야 함: ${city} → ${mt}`);
  await shot('dark');
  // 끌어서 둘러보기
  const az = await get(() => __lab.view.az), box = page.viewportSize();
  await page.mouse.move(box.width / 2, 220); await page.mouse.down(); await page.mouse.move(box.width / 2 - 120, 240, { steps: 6 }); await page.mouse.up();
  check(Math.abs((await get(() => __lab.view.az)) - az) > 3, '드래그로 방향이 바뀌지 않음');
  // 별자리 고르기
  await page.click('#b-find'); await page.locator('#find-list button').first().click(); await page.waitForTimeout(1600);
  check(await get(() => __lab.S.selected >= 0), '별자리 선택'); await shot('story'); await page.click('#story-x');
  // 여름 밤으로
  await page.click('#when'); await page.click('[data-m="7"]'); await page.click('#when'); await page.waitForTimeout(1500); await shot('summer');
  check((await page.textContent('#clock')).includes('7월 15일'), '여름 밤 날짜');
  // 퀴즈: 두 번 맞히고 한 번 틀리기
  await page.click('#b-quiz');
  for (let n = 1; n <= 2; n++) {
    const i = await get(() => { const i = __lab.S.quiz.target; __lab.lookCons(i, true); return i; });
    await page.waitForTimeout(150);
    if (n === 1) await shot('quiz');
    const p = await get((i) => { for (let k = 0; k < __lab.CONS[i].stars.length; k++) { const w = __lab.where(i, k); if (w.ok && document.elementFromPoint(w.x, w.y)?.id === 'over') return w; } }, i);
    if (!p) { check(false, '퀴즈 별이 가려짐 ' + i); break; }
    await page.mouse.click(p.x, p.y); await page.waitForTimeout(100);
    check(await get((n) => __lab.S.quiz.streak === n && __lab.S.quiz.done, n), `퀴즈 ${n}번 정답 처리`);
    if (n < 2) await page.click('#q-next');
  }
  check(await get(() => JSON.parse(localStorage['wonderlab:v1']).constellations.best?.streak >= 2), '연속 기록 저장');
  await page.click('#q-end');
  // 별 궤적
  await page.click('#b-trail'); await page.waitForTimeout(3800); await shot('trail');
  check(await get(() => __lab.S.trail && __lab.S.shift > .8), '궤적 시간 흐름'); await page.click('#b-trail');
}
