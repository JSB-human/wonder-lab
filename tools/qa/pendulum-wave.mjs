export async function play({ page, check, mobile, shot }) {
  const r = await page.evaluate(() => { const L = __lab, g = 980.7, n = L.len.map((l) => 60 / (2 * Math.PI * Math.sqrt(l / g))); const at = (t) => Array.from({ length: 15 }, (_, i) => Math.cos(2 * Math.PI * (L.N0 + i) * t / 60)); const h = at(30); return { n, end: Math.min(...at(60)), half: h.every((v, i) => Math.abs(v - (i % 2 ? -h[0] : h[0])) < 1e-9 && Math.abs(v) > 0.99), near: [L.near(2, 30), L.near(3, 40.5), L.near(4, 14), L.near(1, 59)] }; });
  check(r.n.every((v, i) => Math.abs(v - 51 - i) < 1e-9), '흔들림 수 ' + r.n); check(r.end > 1 - 1e-9 && r.half, '되맞춤 식'); check(r.near.map((v) => v.toFixed(1)).join() === '0.0,0.5,1.0,1.0', '순간 판정 ' + r.near);
  // 시간 흐름과 멈춤
  const t0 = await page.evaluate(() => __lab.t); await page.waitForTimeout(1000); const t1 = await page.evaluate(() => __lab.t); check(t1 - t0 > 0.7 && t1 - t0 < 1.6, `시간 ${t1 - t0}`);
  await page.click('#b-play'); const a = await page.evaluate(() => __lab.t); await page.waitForTimeout(200); check(a === await page.evaluate(() => __lab.t), '멈춤 실패');
  await page.evaluate(() => { __lab.t = 30; }); await page.click('#views button:nth-child(3)'); await page.waitForTimeout(1200); await shot('half'); await page.click('#views button:nth-child(1)'); await page.evaluate(() => { __lab.t = 5; }); await page.waitForTimeout(1200); await shot('wave');
  // 손으로 당겨 놓기
  const [p, g] = await page.evaluate(() => [__lab.pos(4), __lab.grad(4)]), a0 = await page.evaluate(() => __lab.theta(4)), k = a0 > 0 ? -0.35 : 0.35; await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + g[0] * k, p.y + g[1] * k, { steps: 8 }); await page.waitForTimeout(150); const pull = await page.evaluate(() => __lab.pull); check(Math.abs(pull - a0 - k) < 0.06, `당기기 ${pull}`); await shot('pull'); await page.mouse.up(); await page.waitForTimeout(200); check(await page.evaluate(() => Number.isNaN(__lab.pull) && __lab.t < 1 && __lab.play), '놓기 실패');
  // 길이 다시 계산, 달
  await page.click('#span button:nth-child(1)'); check(await page.evaluate(() => __lab.T === 30 && __lab.len.every((l, i) => Math.abs(l - 980.7 * (30 / (2 * Math.PI * (__lab.N0 + i))) ** 2) < 1e-9)), '길이 계산'); await page.click('#b-moon'); check(await page.evaluate(() => Math.abs(__lab.period() / 30 - Math.sqrt(980.7 / 162.5)) < 1e-9), '달 주기'); await page.click('#b-moon');
  // 순간 잡기
  await page.click('#b-game'); for (const s of [30.2, 20.1, 15, 59.9]) { await page.evaluate((v) => { __lab.t = v; }, s); await page.click('#b-play'); if (s === 20.1) await shot('game'); await page.click('#b-play'); }
  const e = await page.evaluate(() => WonderLab.load()['pendulum-wave'].best.err); check(e > 0 && e < 2.5, `기록 ${e}`);
}
