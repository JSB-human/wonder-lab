export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state);
  const r = await page.evaluate(() => { const L = __lab, o = L.orbit(L.B[3]); const e0 = L.energy(); for (let i = 0; i < 600; i++) L.advance(.0028); return { T: o.T, e: o.e, de: Math.abs((L.energy() - e0) / e0) }; });
  check(Math.abs(r.T - 1) < .01 && Math.abs(r.e - .017) < .01, `지구 주기 ${JSON.stringify(r)}`); check(r.de < 1e-3, `에너지 ${r.de}`); await shot('solar');
  let s = await S(); const w = mobile ? 390 : 1280, h = mobile ? 844 : 800, n = s.n; const cx = s.screen[0][0], cy = s.screen[0][1], X = cx - (mobile ? 95 : 250), Y = cy + (mobile ? 95 : 130);
  await page.mouse.move(X, Y); await page.mouse.down(); await page.mouse.move(X - 30, Y + 70, { steps: 5 }); await page.waitForTimeout(150); await shot('aim'); await page.mouse.up(); await page.waitForTimeout(300); s = await S(); check(s.n === n + 1, `발사 안 됨 ${s.n}`);
  await page.mouse.click(...s.screen[0]); await page.waitForTimeout(200); await shot('tag'); check(await page.locator('#tag').isVisible(), '표가 안 나옴'); await page.click('#t-x');
  // 여덟 팔 자가 5년 뒤에도 유지되는지
  const e = await page.evaluate(() => { __lab.openMap('eight'); for (let i = 0; i < 1800; i++) __lab.advance(.0028); return __lab.state.n + ':' + Math.max(...__lab.B.map((b) => Math.hypot(b.x, b.y))).toFixed(2); }); check(e.startsWith('3:1.'), `8자 ${e}`); await shot('eight');
  // 고리: 별 옆으로 행성을 떨어뜨린다
  await page.evaluate(() => { __lab.startTask(__lab.TASKS[1]); __lab.add(1, 0, 0, 3, 1e-3); for (let i = 0; i < 340; i++) __lab.advance(.0028); }); await page.waitForTimeout(400); await shot('ring'); s = await S(); check(s.stats.shred === 1 && s.dust > 60 && s.taskDone, `로슈 ${JSON.stringify(s)}`);
  await page.evaluate(() => { __lab.startTask(__lab.TASKS[2]); const v = Math.sqrt(4 * Math.PI ** 2 * 2) / 2; __lab.add(-.5, 0, 0, -v, 1); __lab.add(.5, 0, 0, v, 1); for (let i = 0; i < 1100; i++) __lab.advance(.0028); }); await page.waitForTimeout(300); s = await S(); check(s.taskDone && s.won.includes('binary'), `쌍성 과제 ${JSON.stringify(s)}`); await shot('won');
  // 누르기만으로 쌍둥이 별 과제가 풀리는지
  await page.evaluate(() => __lab.startTask(__lab.TASKS[2])); await page.waitForTimeout(500); const u = mobile ? 60 : 110; await page.mouse.click(w / 2 - u, h / 2); await page.mouse.click(w / 2 + u, h / 2);
  s = await page.evaluate(() => { for (let i = 0; i < 1150; i++) __lab.advance(.0028); return __lab.state; }); check(s.taskDone && s.screen.every(([x, y]) => x > 0 && x < w && y > 0 && y < h), `누르기 쌍성 ${JSON.stringify(s)}`);
  // 과제를 화면 조작만으로 끝낸다: 과제 단추 → 시작 → 천체 고르기 → 누르기 → 빨리
  const done = [], solve = async (i, id, picks) => { await page.click('#b-task'); await page.click(`#task-list button[data-i="${i}"]`); await page.waitForTimeout(900); const k = await page.evaluate(() => __lab.scale); for (const [kind, x, y] of picks) { await page.click(`#kinds [data-k="${kind}"]`); const [ox, oy] = await page.evaluate(() => __lab.origin); await page.mouse.click(ox + x * k, oy - y * k); await page.waitForTimeout(60); } await page.waitForTimeout(150); await shot(`do-${id}`); if ((await page.getAttribute('#b-fast', 'aria-pressed')) === 'false') await page.click('#b-fast'); const t = Date.now(); await page.waitForFunction(() => __lab.state.taskDone, null, { timeout: 14000 }).catch(() => {}); const q = await S(); check(q.taskDone && q.won.includes(id), `과제 ${id} 못 끝냄 ${JSON.stringify(q)}`); done.push(`${id} ${((Date.now() - t) / 1000).toFixed(1)}s n${q.n}`); };
  await solve(0, 'circle', [[0, 1, .2]]); await solve(3, 'tatooine', [[0, 1.75, .1]]); await solve(4, 'three', [[3, -.2, 0], [3, .25, 0], [3, 1.9, .2]]); if ((await page.getAttribute('#b-fast', 'aria-pressed')) === 'true') await page.click('#b-fast');
  await page.evaluate(() => { __lab.openMap('trojan'); for (let i = 0; i < 1500; i++) __lab.advance(.0028); }); await page.waitForTimeout(200); await shot('trojan'); await page.click('#b-task'); await shot('tasks'); await page.click('#tasks-x');
  console.log(mobile ? 'm' : 'pc', JSON.stringify(r), e, done.join(', '));
}
