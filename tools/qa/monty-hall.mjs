export async function play({ page, check, mobile, shot }) {
  // 공정한가: 자동차 자리는 고르고, 사회자는 고른 문과 자동차 문을 열지 않으며, 고를 수 있는 염소 문은 반반 연다
  const f = await page.evaluate(() => { const L = window.__lab, N = 60000, o = { car: [0, 0, 0], bad: 0, sw: 0, both: [0, 0], n: 0, h: 0, hbad: 0 }; for (let k = 0; k < N; k++) { const g = L.deal(3), i = k % 3; o.car[g.car]++; const h = L.host(g, i); if (h.toOpen.length !== 1 || h.toOpen[0] === i || h.toOpen[0] === g.car || h.other === i) o.bad++; if (h.other === g.car) o.sw++; if (g.car === i) { o.n++; o.both[h.toOpen[0] === (i + 1) % 3 ? 0 : 1]++; } } for (let k = 0; k < 3000; k++) { const g = L.deal(100), h = L.host(g, k % 100); if (h.toOpen.length !== 98 || h.toOpen.includes(g.car) || h.toOpen.includes(k % 100)) o.hbad++; if (h.other === g.car) o.h++; } return { car: o.car.map((v) => v / N), bad: o.bad, sw: o.sw / N, both: o.both.map((v) => v / o.n), hbad: o.hbad, h: o.h / 3000 }; });
  check(f.bad === 0 && f.hbad === 0, `사회자가 열면 안 되는 문을 엶 ${JSON.stringify(f)}`); check(f.car.every((v) => Math.abs(v - 1 / 3) < 0.012), `자동차 자리 치우침 ${f.car}`); check(Math.abs(f.sw - 2 / 3) < 0.012, `바꾸기 승률 ${f.sw}`); check(Math.abs(f.both[0] - 0.5) < 0.02, `염소 문 고르기 치우침 ${f.both}`); check(f.h > 0.975, `문 100개 바꾸기 승률 ${f.h}`); if (!mobile) console.log('  공정', JSON.stringify(f));
  const s = () => page.evaluate(() => window.__lab.s), phase = (p) => page.waitForFunction((x) => window.__lab.s.phase === x, p);
  await page.evaluate(() => { window.__lab.T.fast = true; });
  if (mobile) await page.touchscreen.tap(195, 400); else await page.mouse.click(640, 380); // 가운데 문
  await page.waitForTimeout(100); check((await s()).picked === 1, '무대의 문을 눌러 고르기');
  await phase('decide'); await page.waitForTimeout(900); await shot('decide');
  let g = await s(); check((await page.evaluate(() => window.__lab.stage.doors.map((d) => d.goat.visible).indexOf(false))) === g.car && (await page.evaluate(() => window.__lab.stage.doors.filter((d) => d.goat.visible).length)) === 2, '염소가 두 마리가 아님'); check(g.opened === 1 && g.other !== g.picked && (g.car === g.picked || g.car === g.other), '염소 문만 열림');
  await page.evaluate(() => { window.__lab.T.fast = false; });
  await page.click('.acts .k-btn--go'); await page.waitForTimeout(3700); await shot('final'); await page.evaluate(() => { window.__lab.T.fast = true; }); await phase('done'); await page.waitForTimeout(1600); check(await page.evaluate(() => window.__lab.stage.disco) > 0.5, '거울 공이 안 내려옴');
  // 염소를 톡 치면 뛴다
  const gp = await page.evaluate(() => { const d = window.__lab.stage.doors.find((q) => q.goat.visible && !['in', 'leap'].includes(q.act.mode)), p = d.goat.position; return [...window.__lab.stage.pxOf(p.x, p.y + 0.85, p.z), window.__lab.stage.doors.indexOf(d)]; }); if (gp[1] < (mobile ? 600 : 560)) { await page.mouse.click(gp[0], gp[1]); await page.waitForTimeout(60); check(await page.evaluate(() => Math.min(...window.__lab.stage.doors.map((d) => d.hopT))) < 0.6, '염소를 쳐도 안 뜀'); } await shot('party');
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
