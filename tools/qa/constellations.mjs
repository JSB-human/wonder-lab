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
  const y0 = await get((x) => { for (let y = 170; y < 330; y += 6) if (!__lab.starNear(x, y, 28)) return y; return 220; }, box.width / 2); // 별이 없는 자리에서 끈다
  await page.mouse.move(box.width / 2, y0); await page.mouse.down(); await page.mouse.move(box.width / 2 - 120, y0 + 20, { steps: 6 }); await page.mouse.up();
  check(Math.abs((await get(() => __lab.view.az)) - az) > 3, '드래그로 방향이 바뀌지 않음');
  // 별을 손으로 이으면 그림이 떠오른다
  await page.waitForTimeout(400); const hand = await get(() => { __lab.S.bloom = 0; const i = __lab.S.best; __lab.view.vaz = __lab.view.valt = 0; __lab.lookCons(i, true); return i; }); await page.waitForTimeout(150);
  const seg = await get((i) => __lab.CONS[i].edges.map((e) => e.map((k) => __lab.where(i, k))), hand);
  await page.mouse.move(seg[0][0].x, seg[0][0].y); await page.mouse.down(); for (const e of seg) for (const q of e) await page.mouse.move(q.x, q.y, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(500);
  check(await get((i) => __lab.found.has(i) && __lab.S.selected === i && __lab.CONS[i].a > .4, hand), '별을 다 이으면 그림이 떠오른다'); await shot('figure'); await page.click('#story-x'); await page.waitForTimeout(300);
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
