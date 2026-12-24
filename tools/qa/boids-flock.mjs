export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state); const w = mobile ? 390 : 1280, h = mobile ? 844 : 800;
  let s = await S(); check(s.N > 2000, `마릿수 ${s.N}`);
  let c = await page.evaluate(() => __lab.screen()); check(c[0] > 0 && c[0] < w, `무리가 화면 밖 ${c}`); await page.mouse.move(...c); await page.mouse.down(); await page.waitForTimeout(800); await shot('dive'); c = await page.evaluate(() => __lab.screen()); await page.mouse.move(...c, { steps: 5 }); await page.waitForTimeout(700); await page.mouse.up();
  let mx = 1, dread = 0; for (let i = 0; i < 16 && (i < 4 || mx < 2); i++) { if (i === 9) { c = await page.evaluate(() => __lab.screen()); await page.mouse.click(...c); } await page.waitForTimeout(300); s = await S(); mx = Math.max(mx, s.groups); dread = Math.max(dread, s.dread); if (i === 0) await shot('split'); }
  // 덮치는 순간 시간이 느려지고, 물을 누르면 물결이 번진다
  { await page.waitForTimeout(1500); c = await page.evaluate(() => __lab.screen()); check(c[0] > 0 && c[0] < w && c[1] > 0, `덮친 뒤 무리가 화면 밖 ${c}`); await page.mouse.click(...c); let lo = 1; for (let i = 0; i < 50 && lo > .6; i++) { await page.waitForTimeout(50); lo = Math.min(lo, await page.evaluate(() => __lab.slow)); } check(lo < .6, `느려지지 않음 ${lo}`); await page.waitForTimeout(1500); await page.mouse.click(w * .4, h * .78); await page.waitForTimeout(120); { const r = await page.evaluate(() => JSON.stringify(__lab.rip.map((r) => r.map((v) => +v.toFixed(2))))); check(JSON.parse(r).some((r) => r[3] > 1 && r[2] < 2), `물결 ${r}`); } await shot('water'); }
  check(dread > .02, `놀라지 않음 ${dread}`); check(mx >= 2, `갈라지지 않음 ${mx}`);
  if (mobile) { // 좁은 화면에서도 단추 넷이 모두 화면 안에 있고 글자가 잘리지 않는다
    await page.setViewportSize({ width: 360, height: 640 }); for (let k = 0; k < 2; k++) { await page.waitForTimeout(250); const cut = await page.evaluate(() => [...document.querySelectorAll('.bar button')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent)); check(!cut.length, `360px에서 잘림 ${cut}`); await page.click('#b-land'); }
  }
  console.log(mobile ? 'm' : 'pc', 'N', s.N, 'ms', s.ms.toFixed(2), 'groups', mx, 'dread', dread.toFixed(2), s.msg);
  await page.click('#b-land'); for (let i = 0; i < 24 && (s = await S()).sat < s.N * .85; i++) await page.waitForTimeout(400); check(s.sat > s.N * .8, `앉지 않음 ${s.sat}`); await shot('rest');
  // 앉은 물을 건드리면 날아오른다
  { const v = page.viewportSize(); await page.mouse.click(v.width * .5, v.height * .72); } await page.waitForTimeout(900); await shot('lift'); await page.waitForTimeout(1500); s = await S(); check(s.sat < s.N * .5, `날지 않음 ${s.sat}`);
  // 이끌기: 손이 지난 길을 따라 띠가 된다
  await page.click('[data-tool="lead"]'); const v = page.viewportSize(); await page.mouse.move(v.width * .25, v.height * .3); await page.mouse.down(); for (let i = 1; i <= 30; i++) { await page.mouse.move(v.width * (.25 + .5 * i / 30), v.height * .3); await page.waitForTimeout(40); } await page.waitForTimeout(700); c = await page.evaluate(() => __lab.screen()); await shot('lead'); await page.mouse.up(); check(c[0] > v.width * .4, `이끌리지 않음 ${c}`);
  await page.click('#b-rule'); await page.locator('#s-sun').fill('1'); await page.waitForTimeout(1500); await shot('rule');
}
