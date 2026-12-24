export async function play({ page, check, mobile, shot }) {
  const st = () => page.evaluate(() => { const L = window.__lab, F = L.F(), b = L.balls.filter((q) => q.vy > 0).sort((p, q) => q.y - p.y)[0] || L.balls[0]; return { mode: L.G.mode, score: L.G.score, lives: L.G.lives, stage: L.G.stage, left: L.bricks.filter((q) => !q.dead && q.type !== 'f').length, bx: b ? F.x + b.x * F.s : null, y: F.y + F.h - 60, cx: F.x + F.w / 2 }; });
  // 실제 포인터로 공을 따라간다
  const chase = async (ms, until) => { const t = Date.now(); let s; while (Date.now() - t < ms) { s = await st(); if (until(s)) return s; if (s.mode === 'serve') { await page.mouse.move(s.cx, s.y); await page.mouse.down(); await page.mouse.up(); } if (s.bx != null) await page.mouse.move(s.bx + Math.sin(Date.now() / 180) * 24, s.y); await page.waitForTimeout(12); } return s; };
  let s = await st(); check(s.mode === 'serve', '처음은 발사 대기');
  if (mobile) { await page.touchscreen.tap(s.cx, s.y); await page.waitForTimeout(200); check((await st()).mode === 'play', '손을 떼면 발사'); }
  s = await chase(5200, () => false); check(s.score > 0, `벽돌을 맞히면 점수 (${s.score})`); await shot('play');
  await page.evaluate(() => { __lab.leave(2); __lab.G.lives = 3; });
  s = await chase(22000, (q) => q.mode === 'clear'); check(s.mode === 'clear', `다 깨면 그림이 다시 모인다 (${s.mode}, 남음 ${s.left})`); await page.waitForTimeout(2600); await shot('alive');
  s = await chase(22000, (q) => q.stage === 2 && q.mode === 'serve'); check(s.stage === 2, `한 쪽을 다 깨면 다음 쪽 (${s.stage}, ${s.mode}, 남음 ${s.left})`);
  await page.evaluate(() => { __lab.go(1); __lab.leave(1); __lab.G.mode = 'play'; const q = __lab.bricks.find((b) => !b.dead && b.type !== 'f'), b = __lab.balls[0]; Object.assign(b, { x: q.x + 20, y: q.y + 190, vx: 0, vy: -400 }); window.__cine = 0; const id = setInterval(() => { window.__cine = Math.max(window.__cine, __lab.G.cine); if (__lab.G.mode !== 'play') clearInterval(id); }, 10); });
  check(await page.waitForFunction(() => __lab.G.mode === 'clear', null, { timeout: 5000 }).then(() => true, () => false), '마지막 한 장을 맞힌다'); check(await page.evaluate(() => window.__cine) > .4, '마지막 한 장 앞에서 느려진다');
  await page.evaluate(() => __lab.go(8)); await page.waitForTimeout(600); s = await chase(2600, () => false); await shot('boss');
  await page.evaluate(() => { __lab.weaken(); __lab.G.lives = 5; __lab.G.timers.plane = 30; });
  s = await chase(20000, (q) => q.mode === 'win'); check(s.mode === 'win', `용을 이길 수 있다 (${s.mode})`);
  await page.waitForTimeout(2900); await shot('win'); check(await page.locator('#card').isVisible(), '엔딩 카드');
  await page.evaluate(() => { __lab.go(3); __lab.G.lives = 1; }); await page.waitForTimeout(500); s = await st();
  await page.mouse.move(s.cx, s.y); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(150);
  await page.evaluate(() => { __lab.balls[0].vx = 40; __lab.balls[0].vy = 420; __lab.balls[0].x = 30; }); await page.mouse.move(s.cx + 120, s.y); await page.waitForTimeout(2300);
  s = await st(); check(s.mode === 'over', `공을 다 놓치면 끝 (${s.mode})`); await shot('over');
  await page.locator('#c-acts button').first().click(); s = await st(); check(s.mode === 'serve' && s.lives === 3 && s.score === 0 && s.stage === 3, '다시 시작');
  const rec = await page.evaluate(() => [JSON.parse(localStorage['wonderlab:v1'])['brick-breaker'].best?.score, +localStorage.wl_brick_best]); check(rec[0] > 0 && rec[0] === rec[1], `기록 ${rec}`);
  await page.locator('#b-pages').click(); await page.waitForTimeout(200); await shot('sheet'); await page.locator('#b-close').click();
}
