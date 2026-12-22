export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state); const w = mobile ? 390 : 1280, h = mobile ? 844 : 800;
  let s = await S(); check(s.N > 2000, `마릿수 ${s.N}`);
  let c = await page.evaluate(() => __lab.screen()); check(c[0] > 0 && c[0] < w, `무리가 화면 밖 ${c}`); await page.mouse.move(...c); await page.mouse.down(); await page.waitForTimeout(800); await shot('dive'); c = await page.evaluate(() => __lab.screen()); await page.mouse.move(...c, { steps: 5 }); await page.waitForTimeout(700); await page.mouse.up();
  let mx = 1, dread = 0; for (let i = 0; i < 12; i++) { await page.waitForTimeout(300); s = await S(); mx = Math.max(mx, s.groups); dread = Math.max(dread, s.dread); if (i === 0) await shot('split'); }
  check(dread > .02, `놀라지 않음 ${dread}`); check(mx >= 2, `갈라지지 않음 ${mx}`);
  console.log(mobile ? 'm' : 'pc', 'N', s.N, 'ms', s.ms.toFixed(2), 'groups', mx, 'dread', dread.toFixed(2), s.msg);
  await page.click('#b-land'); for (let i = 0; i < 24 && (s = await S()).sat < s.N * .85; i++) await page.waitForTimeout(400); check(s.sat > s.N * .8, `앉지 않음 ${s.sat}`); await shot('rest');
  await page.click('#b-land'); await page.waitForTimeout(900); await shot('lift'); await page.waitForTimeout(1500); s = await S(); check(s.sat < s.N * .5, `날지 않음 ${s.sat}`);
  await page.click('#b-rule'); await page.locator('#s-sun').fill('1'); await page.waitForTimeout(1500); await shot('rule');
}
