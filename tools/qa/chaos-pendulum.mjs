export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state);
  // 첫 화면부터 빛이 그려져 있고, 벌어진 차이가 눈앞에서 불어난다
  let s0 = await S(); check(s0.diff === 1 && s0.simT >= 1.8, `첫 화면 ${s0.simT}`); if (!s0.splitAt) check(/지금 벌어진 차이/.test(await page.evaluate(() => new Promise((r) => setTimeout(() => r(document.querySelector('#t-line').textContent), 150)))), '벌어지는 차이 글'); await shot('before');
  for (let i = 0; i < 24 && !(await S()).splitAt; i++) await page.waitForTimeout(500);
  let s = await S(); check(s.splitAt > 1, `갈라지지 않음 ${JSON.stringify(s)}`); check(s.err < 1e-4, `에너지 오차 ${s.err}`);
  await page.waitForTimeout(1500); await shot('split');
  console.log('split', s.splitAt.toFixed(2), 'err', s.err.toExponential(1), JSON.stringify(await page.evaluate(() => [1, .01, 1e-4, 1e-6].map((d) => +__lab.splitTime(__lab.pose.a1, __lab.pose.a2, d, 9.81).toFixed(1)))));
  // 차이를 백 배 줄여 다시 놓으면 더 오래 버틴다
  check(await page.textContent('#b-again') === '백 배 더 똑같이', '다음 단추'); const first = s.splitAt; await page.click('#b-again'); for (let i = 0; i < 40 && !(await S()).splitAt; i++) await page.waitForTimeout(500); s = await S(); check(s.diff === .01 && s.splitAt > first, `백 배 ${first} → ${s.splitAt}`); check(/백 배 줄여도/.test(await page.textContent('#verdict')), '견주는 글'); await shot('again');
  // 잡아 놓기
  const p = s.paper; await page.mouse.move(p.x + p.s * .5, p.y + p.s * .8); await page.mouse.down(); await page.mouse.move(p.x + p.s * .85, p.y + p.s * .35, { steps: 6 }); await shot('hold'); s = await S(); check(s.held, '잡히지 않음'); await page.mouse.up(); await page.waitForTimeout(300);
  s = await S(); check(!s.held && s.simT > .1 && s.simT < 2, '놓은 뒤 다시 시작하지 않음');
  await page.click('#b-set'); await page.click('[data-key="n"] [data-v="30"]'); await shot('set'); await page.click('#set-x'); s = await S(); check(s.N === 30, '개수');
  await page.click('#b-diff'); await page.waitForTimeout(900); await shot('diff'); await page.click('#d-x');
  await page.click('#b-map'); await page.waitForTimeout(2200); await shot('map'); await page.click('#m-in'); await page.waitForTimeout(1200); await shot('zoom'); await page.click('#m-go');
  await page.waitForTimeout(2500); await page.click('#b-print'); await page.waitForTimeout(3800); await shot('print'); await page.click('#p-x');
}
