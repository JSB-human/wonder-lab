export async function play({ page, check, mobile, shot }) {
  const g = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, f: window.__lab.floor }));
  const cx = g.w / 2, cy = g.f * (mobile ? 0.62 : 0.54), r = Math.min(g.w * 0.36, g.f * (mobile ? 0.26 : 0.34));
  const draw = async (wob, sweep = 1.01, n = 64) => {
    const at = (i) => { const a = -1.4 + (i / n) * sweep * Math.PI * 2, q = r * (1 + wob * (Math.sin(a * 2 + 0.6) + 0.5 * Math.sin(a * 3))); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
    await page.mouse.move(...at(0)); await page.mouse.down(); for (let i = 1; i <= n; i++) { await page.mouse.move(...at(i)); if (i === (n * 0.7 | 0)) await shot('draw'); } await page.mouse.up();
  };
  const res = () => page.evaluate(() => { const q = window.__lab.res; return q && { ok: q.ok, score: q.score, code: q.code }; });
  const idle = () => page.waitForFunction(() => !window.__lab.busy, null, { timeout: 7000 });
  await draw(0.035); const a = await res(); check(a?.ok && a.score > 60 && a.score < 96, '찌그러진 원 점수 ' + JSON.stringify(a)); await page.waitForTimeout(700); await shot('compass'); await idle(); await shot('result'); check(await page.evaluate(() => !!window.__lab.rolling), '채점 뒤 굴러가지 않음'); await page.waitForTimeout(1500); await shot('roll'); await page.waitForFunction(() => !window.__lab.rolling, null, { timeout: 7000 });
  await page.click('#b-sheet'); await page.waitForTimeout(250); await shot('sheet'); check(await page.locator('#sheet table tr').count() === 4, '채점표 줄'); await page.click('#sheet [data-close]');
  await page.click('#b-again'); await page.waitForTimeout(250); await shot('wipe'); await idle(); check(await res() === null, '지워지지 않음');
  await page.click('#b-blind'); await draw(0.002); const b = await res(); check(b?.ok && b.score > 95 && b.score > a.score, '둥근 원 점수 ' + JSON.stringify(b)); await idle();
  const s = await page.evaluate(() => ({ e: JSON.parse(localStorage.getItem('wonderlab:v1'))['perfect-circle'], n: window.__lab.today.length })); check(s.e.best.score === a.score && s.e.blindBest === b.score && s.n === 2, '기록 ' + JSON.stringify(s));
  await draw(0.01, 0.6); const c = await res(); check(c && !c.ok && c.code === 'partial', '덜 그린 원 ' + JSON.stringify(c)); await idle(); check(await page.evaluate(() => window.__lab.fell), '덜 그린 선이 흘러내리지 않음'); await shot('short');
}
