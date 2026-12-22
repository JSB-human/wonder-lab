export async function play({ page, check, mobile, shot }) {
  await page.waitForFunction(() => !!window.__lab && __lab.stones.length === 3);
  const bad = () => page.evaluate(() => __lab.sand.some((v) => !Number.isFinite(v)) || __lab.stones.some((s) => s.map.some((v) => !Number.isFinite(v)))); check(!(await bad()), '높이에 숫자가 아닌 값');
  const tool = (i) => page.click(`#tools button:nth-child(${i})`), pull = async (P, n = 14) => { await page.mouse.move(...P[0]); await page.mouse.down(); for (const q of P.slice(1)) await page.mouse.move(...q, { steps: n }); await page.mouse.up(); };
  // 새 모래에 세 갈래로 곧게 그으면 갈래 수만큼 골이 생긴다
  await page.click('#b-new'); await page.click('#tines button:nth-child(1)'); const y = mobile ? 330 : 380, x0 = mobile ? 60 : 420, x1 = mobile ? 330 : 900; await pull([[x0, y], [x1, y]], 24);
  const g = await page.evaluate(([x, y]) => { const v = []; for (let d = -20; d <= 20; d += 0.5) { let s = 0; for (let k = -8; k <= 8; k++) s += __lab.at(x + k, y + d); v.push(s / 17); } let n = 0, low = false; for (const h of v) { if (h < -1.2 && !low) { n++; low = true; } if (h > 0.3) low = false; } return { n, min: Math.min(...v), max: Math.max(...v) }; }, [(x0 + x1) / 2, y]); check(g.n === 3 && g.max > 1, '갈퀴 골 ' + JSON.stringify(g));
  await page.click('#b-undo'); check(Math.abs(await page.evaluate(([x, y]) => __lab.at(x, y), [(x0 + x1) / 2, y])) < 1.2, '되돌리기');
  // 크기가 다른 돌 셋을 놓고, 한 돌을 세 번 눌러 고리를 두른다
  await tool(3); const P = mobile ? [[200, 330], [95, 450], [300, 510]] : [[640, 330], [420, 480], [900, 500]]; for (const [x, yy] of P) { await page.mouse.move(x, yy); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); } check(await page.evaluate(() => __lab.stones.length === 3 && __lab.got.has('three')), '돌 셋');
  await tool(1); for (let i = 0; i < 3; i++) { await page.mouse.click(...P[0]); if (i === 0) { await page.waitForTimeout(500); await shot('ring'); } await page.waitForFunction(() => !__lab.orbit.length, null, { timeout: 9000 }); } check(await page.evaluate(() => __lab.stones[0].count === 3 && __lab.got.has('ring')), '고리 세 겹');
  await tool(4); const r = await page.evaluate(() => __lab.stones[0].r); await pull([[P[0][0] - r, P[0][1] + 10], [P[0][0] - r * 0.7, P[0][1] + r * 0.8]]); check(await page.evaluate(() => __lab.moss.length > 1 && __lab.got.has('moss')), '이끼');
  await page.fill('#sun', '97'); await page.waitForTimeout(700); await shot('dusk'); check(await page.evaluate(() => WonderLab.load()['zen-garden'].best.done === 4), '글감 저장');
  await page.fill('#sun', '20'); await tool(5); await page.mouse.click(...P[2]); check(await page.evaluate(() => __lab.stones.length === 2), '거두기');
  const dl = page.waitForEvent('download', { timeout: 6000 }).catch(() => null); await page.click('#b-save'); check(!!(await dl), '사진 저장'); await page.click('#b-idea'); await page.waitForTimeout(150); await shot('ideas'); await page.click('#b-shut');
  // 다시 열어도 정원이 남고, 깨진 기록이어도 열린다
  await page.waitForTimeout(1000); await page.evaluate(() => __lab.write()); await page.reload(); await page.waitForFunction(() => !!window.__lab); check(await page.evaluate(() => __lab.stones.length === 2 && __lab.moss.length > 1), '정원 이어 보기'); await page.evaluate(() => __lab.leafNow()); await page.waitForTimeout(900); check(await page.evaluate(() => !!__lab.leaf), '단풍잎'); check(!(await bad()), '이어 본 높이값');
  await page.evaluate(() => { localStorage.setItem('wl_zen_garden', '{"v":1,"W":"x"'); localStorage.setItem('wl_zen_ideas', '5'); }); await page.reload(); await page.waitForFunction(() => !!window.__lab && __lab.stones.length === 3);
}
