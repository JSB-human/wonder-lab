export async function play({ page, check, mobile, shot }) {
  const st = () => page.evaluate(() => __lab.state), run = async (n) => { const a = (await st()).step; await page.waitForFunction((k) => __lab.state.step >= k, a + n, { timeout: 25000, polling: 100 }); }; // 계산 걸음(초당 360)으로 기다려 느린 컴퓨터에서도 같은 순간을 본다
  await page.waitForTimeout(700); { // 첫 장면: 금붕어 못. 톡, 문지르기, 꾹 눌렀다 놓기
    const t = (await st()).tank, near = () => page.evaluate(() => { const s = __lab.state; return Math.min(...__lab.fish.map((f) => Math.hypot(f.x - s.W / 2, f.y - s.H / 2))); }), cx = t.x + t.w / 2, cy = t.y + t.h / 2;
    check(await page.evaluate(() => __lab.st.scene === 'rain' && __lab.fish.length === 5 && __lab.floats.length === 9), '못에서 시작'); await page.evaluate(() => { const s = __lab.state; __lab.fish[0].x = s.W / 2 + 12; __lab.fish[0].y = s.H / 2; }); const n0 = await near();
    await page.mouse.click(cx, cy); check(await page.evaluate(() => __lab.beads) > 3, '톡 치면 물방울이 튄다'); await run(170); check(await near() > n0 + 8, `금붕어가 달아난다 ${n0} → ${await near()}`);
    const f0 = await page.evaluate(() => __lab.floats.map((q) => [q.x, q.y])); await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(1000); await page.mouse.up(); await run(40); const pk = await page.evaluate(() => __lab.peak()), bd = await page.evaluate(() => __lab.beads); check(pk > .35 && pk <= 6.5 && bd > 12, `꾹 눌렀다 놓으면 크게 첨벙 ${pk.toFixed(2)} 방울 ${bd}`); await shot('splash');
    await run(250); check(await page.evaluate((a) => __lab.floats.some((q, i) => Math.hypot(q.x - a[i][0], q.y - a[i][1]) > 4), f0), '꽃잎이 물결에 떠밀린다');
  }
  await page.click('[data-scene="slit"]'); await run(1400); await shot('slit');
  let m = await page.evaluate(() => __lab.match()), pk = await page.evaluate(() => __lab.peak()); check(m > .85, `이론과 어긋남 ${m}`); check(pk < 5 && pk > .1, `발산 ${pk}`);
  const line = [`slit ${m.toFixed(3)}`, pk.toFixed(2)];
  await page.locator('#s-gap').fill('6.5'); await run(1300); m = await page.evaluate(() => __lab.match()); line.push(`gap7 ${m.toFixed(3)}`); check(m > .75, `간격 바꾼 뒤 ${m}`);
  for (const s of ['two', 'lens', 'dish', 'doppler', 'rain']) {
    await page.click(`[data-scene="${s}"]`); if (s === 'doppler') await page.locator('#s-speed').fill('1.4'); await run(s === 'doppler' ? (mobile ? 400 : 610) : s === 'rain' ? 200 : 1050);
    if (s === 'rain') { const t = (await page.evaluate(() => __lab.state)).tank; await page.click('[data-tool="wall"]'); await page.mouse.move(t.x + t.w * .3, t.y + t.h * .3); await page.mouse.down(); await page.mouse.move(t.x + t.w * .7, t.y + t.h * .35, { steps: 8 }); await page.mouse.up(); await page.click('[data-tool="touch"]'); await page.mouse.click(t.x + t.w * .5, t.y + t.h * .5); await page.waitForTimeout(700); }
    await shot(s); pk = await page.evaluate(() => __lab.peak()); check(pk < 6 && pk > .05, `${s} 발산 ${pk}`); line.push(`${s} ${pk.toFixed(2)}`); if (s === 'two') line.push((await page.evaluate(() => __lab.match())).toFixed(3));
  }
  console.log(mobile ? 'm' : 'pc', line.join(' '));
}
