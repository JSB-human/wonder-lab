export async function play({ page, check, mobile, shot }) {
  const s = () => page.evaluate(() => window.__lab.s), phase = (p) => page.waitForFunction((x) => window.__lab.s.phase === x, p);
  await page.evaluate(() => { window.__lab.T.fast = true; });
  if (mobile) await page.touchscreen.tap(195, 400); else await page.mouse.click(640, 380); // 가운데 문
  await page.waitForTimeout(100); check((await s()).picked === 1, '무대의 문을 눌러 고르기');
  await phase('decide'); await page.waitForTimeout(900); await shot('decide');
  let g = await s(); check(g.opened === 1 && g.other !== g.picked && (g.car === g.picked || g.car === g.other), '염소 문만 열림');
  await page.evaluate(() => { window.__lab.T.fast = false; });
  await page.click('.acts .k-btn--go'); await page.waitForTimeout(3700); await shot('final'); await page.evaluate(() => { window.__lab.T.fast = true; }); await phase('done');
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['monty-hall'].stats[3].sw.length)) === 1, '전적 저장');
  await page.click('.acts .k-btn--go'); check((await s()).phase === 'pick', '다음 판');
  await page.click('#b-mode'); await page.waitForTimeout(500); await shot('hundred');
  await page.click('.acts .k-btn--go'); await phase('decide'); await page.waitForTimeout(700); await shot('ninety8'); check((await s()).opened === 98, '98개 열림');
  await page.click('.acts .k-btn--go'); await phase('done'); await page.waitForTimeout(900); await shot('hwin');
  await page.click('#b-mode'); await page.click('#b-sim'); await page.waitForTimeout(700); await shot('sim1');
  await page.waitForFunction(() => window.__lab.s.simDone); await page.waitForTimeout(200); await shot('sim');
  g = await s(); check(g.sim[0] + g.sim[1] === 1000 && Math.abs(g.sim[0] / 1000 - 2 / 3) < 0.07, '바꾸기 승률 2/3 근처');
  await page.click('#b-back'); check(await page.isHidden('#sim'), '무대로 돌아옴');
  await page.click('#b-why'); await shot('why'); await page.click('#b-why-x');
}
