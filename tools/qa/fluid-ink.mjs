export async function play({ page, check, mobile, shot }) {
  await page.waitForTimeout(2800); await shot('slit');
  let m = await page.evaluate(() => __lab.match()), pk = await page.evaluate(() => __lab.peak()); check(m > .85, `이론과 어긋남 ${m}`); check(pk < 5 && pk > .1, `발산 ${pk}`);
  const line = [`slit ${m.toFixed(3)}`, pk.toFixed(2)];
  await page.locator('#s-gap').fill('6.5'); await page.waitForTimeout(3600); m = await page.evaluate(() => __lab.match()); line.push(`gap7 ${m.toFixed(3)}`); check(m > .75, `간격 바꾼 뒤 ${m}`);
  for (const s of ['two', 'lens', 'dish', 'doppler', 'rain']) {
    await page.click(`[data-scene="${s}"]`); if (s === 'doppler') await page.locator('#s-speed').fill('1.4'); await page.waitForTimeout(s === 'doppler' ? (mobile ? 1100 : 1700) : s === 'rain' ? 600 : 3000);
    if (s === 'rain') { const t = (await page.evaluate(() => __lab.state)).tank; await page.click('[data-tool="wall"]'); await page.mouse.move(t.x + t.w * .3, t.y + t.h * .3); await page.mouse.down(); await page.mouse.move(t.x + t.w * .7, t.y + t.h * .35, { steps: 8 }); await page.mouse.up(); await page.click('[data-tool="touch"]'); await page.mouse.click(t.x + t.w * .5, t.y + t.h * .5); await page.waitForTimeout(700); }
    await shot(s); pk = await page.evaluate(() => __lab.peak()); check(pk < 6 && pk > .05, `${s} 발산 ${pk}`); line.push(`${s} ${pk.toFixed(2)}`); if (s === 'two') line.push((await page.evaluate(() => __lab.match())).toFixed(3));
  }
  console.log(mobile ? 'm' : 'pc', line.join(' '));
}
