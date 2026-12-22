export async function play({ page, check, mobile, shot }) {
  const st = () => page.evaluate(() => ({ score: __lab.G.score, odd: __lab.G.odd, left: __lab.G.left, over: __lab.G.over, n: __lab.G.n, d: __lab.G.p.d })), hit = (i) => page.locator('#board .chip').nth(i).click({ force: true });
  const m = await page.evaluate(() => { let bad = 0, same = 0; for (let k = 0; k < 40; k++) for (let i = 0; i < 40; i++) { const t = __lab.gap(k), p = __lab.pair(Math.random() * 6.28, t); if (Math.abs(p.d - t) > Math.max(.0016, t * .13)) bad++; if (p.a.join() === p.b.join()) same++; } const w = __lab.fromRGB8([255, 255, 255]), r = __lab.fromRGB8([255, 0, 0]); return { bad, same, w, r }; });
  check(!m.bad && !m.same, `색차가 목표와 같다 ${m.bad}/${m.same}`); check(Math.abs(m.w[0] - 1) < .001 && Math.abs(m.r[0] - .628) < .001 && Math.abs(m.r[1] - .2249) < .001, 'OKLab 기준값');
  let s = await st(); await hit(s.odd); s = await st(); check(s.score === 1, '찾으면 다음 장'); const l = s.left; await hit((s.odd + 1) % (s.n * s.n)); s = await st(); check(l - s.left >= 3 && s.score === 1, '틀리면 3초');
  for (let i = 0; i < 25; i++) { s = await st(); await hit(s.odd); if (i === 8) await page.waitForTimeout(900); if (i === 18) { await page.waitForTimeout(600); await shot('play'); } } s = await st(); check(s.score === 26 && s.n === 7, `7×7까지 (${s.score}, ${s.n})`);
  await page.locator('#b-hint').click(); check(await page.locator('.chip.hint').count() === 1, '힌트'); await page.evaluate(() => { __lab.G.left = .6; }); await page.waitForTimeout(2700); s = await st(); check(s.over && await page.locator('#card').isVisible(), '시간이 다 되면 결과'); await shot('over');
  const r = await page.evaluate(() => [JSON.parse(localStorage['wonderlab:v1'])['color-blind'].best?.score, +localStorage.wl_color_best]); check(r[0] === 26 && r[1] === 26, `기록 ${r}`);
  await page.locator('#b-again').click(); s = await st(); check(s.score === 0 && !s.over && s.left === 60, '다시'); await page.locator('#b-mode').click(); s = await st(); await hit(s.odd); s = await st(); await hit((s.odd + 1) % 4); check((await st()).over, '한 번 틀리면 끝'); await page.waitForTimeout(1300); await shot('sudden');
  // 도전 링크: 보낸 주소를 열면 같은 방식으로 시작하고 결과에 승패가 나온다
  const link = await page.evaluate(() => __lab.challengeUrl()); check(/\?beat=1&mode=sudden$/.test(link), `도전 주소 ${link}`);
  await page.goto(link.replace('beat=1', 'beat=2')); await page.waitForFunction(() => window.__lab?.G); check((await page.locator('#found').textContent()).includes('2가지를 넘어'), '도전장 안내');
  for (let i = 0; i < 3; i++) { s = await st(); await hit(s.odd); } s = await st(); await hit((s.odd + 1) % (s.n * s.n)); await page.waitForTimeout(1300); check((await page.locator('#c-goal').textContent()).includes('도전 성공'), '도전 결과'); await shot('goal');
}
