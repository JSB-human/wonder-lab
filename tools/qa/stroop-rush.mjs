export async function play({ page, check, mobile, shot }) {
  const ev = (f, a) => page.evaluate(f, a);
  const plans = await ev(() => Array.from({ length: 200 }, () => { const p = __lab.makePlan(), n = [0, 0, 0, 0]; p.forEach((q) => n[q.c]++); return p.length === 24 && p.filter((q) => q.w === q.c).length === 12 && n.every((v) => v === 6); }).every(Boolean));
  check(plans, '일치·불일치 12장씩, 색마다 6장');
  const s = await ev(() => __lab.summary([{ w: 0, c: 0, rt: 500, ok: true }, { w: 0, c: 1, rt: 620, ok: true }, { w: 0, c: 1, rt: 5000, ok: false }, { w: 1, c: 1, rt: 520, ok: true }]));
  check(s.same === 510 && s.diff === 620 && s.gap === 110, '중앙값 차이 계산');
  const hit = (i) => (mobile ? page.locator('.tin').nth(i).tap() : page.keyboard.press(String(i + 1)));
  await ev(() => { __lab.S.fast = true; });
  const run = async (task, slow) => {
    await hit(task === 'ink' ? 0 : 1);
    for (let k = 0; k < 24; k++) {
      await page.waitForFunction((n) => __lab.S.phase === 'word' && __lab.S.log.length === n, k); const q = await ev(() => __lab.S.cur);
      if (k === 6) await shot(`${task}-word`); await page.waitForTimeout(q.w === q.c ? 170 : 170 + slow);
      await hit(k === 3 ? (q[task === 'ink' ? 'c' : 'w'] + 1) % 4 : q[task === 'ink' ? 'c' : 'w']);
      if (k === 3) check(await ev(() => __lab.S.log.at(-1)?.ok === false), '틀린 장 기록');
    }
    await page.waitForFunction(() => __lab.S.phase === 'done');
  };
  await run('ink', 110); await page.waitForTimeout(1700); await shot('result');
  const r = await ev(() => __lab.S.res); check(r.ok === 23 && r.gap > 40 && r.gap < 260, `차이 ${r.gap}`);
  const b = await ev(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['stroop-rush']); check(b.best?.ms > 100 && typeof b.gapInk === 'number', '기록 저장');
  await page.click('#b-task'); check(await ev(() => __lab.S.task === 'word' && __lab.S.log.length === 0), '뜻 고르기로');
  await hit(0); check(await ev(() => __lab.S.phase === 'demo'), '첫 장에서 틀리면 그대로'); await hit(1); check(await ev(() => __lab.S.phase !== 'demo'), '뜻으로 시작');
  await page.click('#b-new'); check(await ev(() => __lab.S.phase === 'demo'), '새 종이');
}
