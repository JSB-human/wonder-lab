export async function play({ page, check, mobile, shot }) {
  const get = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
  const v = await get(() => { const L = __lab; return { b1: L.boilAt(101325), arm: L.boilAt(6282), now: L.climate(636, 0), bar: L.climate(1e5, 0), low: L.phase(600, 5), ice: L.phase(600, -40), w: L.phase(101325, 20), b: L.phase(2000, 30) }; });
  check(Math.abs(v.b1 - 100) < 0.3, `끓는점 ${v.b1}`); check(Math.abs(v.arm - 37) < 0.5, `37도 ${v.arm}`); check(Math.abs(v.now.mean + 56.5) < 1 && Math.abs(v.bar.mean + 19.65) < 0.2, `기온 ${JSON.stringify(v.now)}`); check(v.low === 'vapor' && v.ice === 'ice' && v.w === 'water' && v.b === 'boil', '상태 판정');
  check(await get(() => __lab.cups.every((c) => c.s === 'ice')), '지금 화성은 얼음');
  await page.locator('#r-heat').fill('52'); await wait(2600); check(await get(() => __lab.cups[0].s === 'boil' && __lab.st.found.has(0)), '찬물이 끓기'); await shot('boil');
  await page.click('#b-reset'); for (let i = 0; i < 4; i++) await page.locator('#real button').nth(i).click(); await wait(1600); check(await get(() => __lab.cups.every((c) => c.s === 'ice') && __lab.st.found.has(1) && __lab.st.found.has(2)), '알려진 CO2로는 부족'); await shot('all');
  const b = await page.locator('#dia').boundingBox(), p = await get(() => [__lab.dx(12), __lab.dy(100000)]); await page.mouse.move(b.x + 80, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x + p[0], b.y + p[1], { steps: 4 }); await page.mouse.up(); await wait(5200); check(await get(() => __lab.cups[0].s === 'water' && __lab.sc.lvl > 0), '적도에 물'); await shot('lake');
  await page.locator('#r-heat').fill('45'); await wait(1500); check(await get(() => __lab.st.found.size === 5), '다섯 발견'); await shot('warm'); check(await get(() => WonderLab.load()['mars-terraform'].best.found === 5), '기록'); await page.click('#b-reset'); await wait(1500); check(await get(() => __lab.cups[0].s === 'ice'), '되돌리기');
}
