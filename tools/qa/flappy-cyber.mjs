export async function play({ page, check, mobile, shot }) {
  const st = () => page.evaluate(() => { const { G, P, V, gates, gy, flip } = __lab, px = G.x + V.px, g = gates.find((q) => q.x > px - 50); return { mode: G.mode, n: G.n, y: P.y, vy: P.vy, page: G.page, tape: G.tape, flip: !!flip, stars: G.stars, want: g ? gy(g) + (Math.abs(g.x - px) < 130 ? 26 : 20) : V.h * .45 }; });
  const poke = () => (mobile ? page.touchscreen.tap(200, 520) : page.keyboard.press('Space'));
  check((await st()).mode === 'demo', '첫 화면은 시범'); await page.locator('#c-acts button').first().click(); check((await st()).mode === 'ready', '누를 때까지 기다린다'); let a = await st(); await poke(); await page.waitForTimeout(60); a = await st(); check(a.mode === 'play', '누르면 출발');
  // 실제 입력으로 난다 (판정은 페이지 안에서 하고, 누르기는 진짜 이벤트로)
  await page.evaluate(() => { const cv = document.querySelector('#cv'); window.__fly = setInterval(() => { const { G, P, V, gates, gy } = __lab; if (G.mode !== 'play') return; const px = G.x + V.px, g = gates.find((q) => q.x > px - 46), y = g ? gy(g) : V.h * .45; if (P.y > y + 22 && P.vy > -60) cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 300, pointerType: 'touch' })); }, 8); });
  await page.waitForTimeout(7000); a = await st(); check(a.n >= 2, `틈을 지난다 ${a.n}`); await shot('play');
  await page.evaluate(() => __lab.end()); await page.waitForTimeout(450); await shot('flip'); await page.waitForTimeout(1100); a = await st(); check(a.page === 1, `다음 장 ${a.page}`); await shot('stamp'); await page.waitForTimeout(2300); await shot('grid');
  for (const n of [2, 3]) { await page.evaluate((k) => __lab.toPage(k), n); await page.waitForTimeout(2600); await shot(`page${n}`); }
  await page.evaluate(() => { clearInterval(window.__fly); __lab.G.tape = 1; __lab.G.n = 7; __lab.P.y = 200; }); await page.waitForTimeout(1500); a = await st(); check(a.tape === 0 && a.mode === 'play' || a.mode === 'over', '테이프로 한 번 버틴다'); await page.waitForTimeout(3600); a = await st(); check(a.mode === 'over', `떨어지면 끝 (${a.mode})`); await shot('over');
  check(await page.evaluate(() => JSON.parse(localStorage['wonderlab:v1'])['flappy-cyber'].best?.score >= 7), '기록'); await page.locator('#c-acts button').first().click(); a = await st(); check(a.mode === 'ready' && a.n === 0, '다시 접기');
}
