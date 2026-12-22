export async function play({ page, check, mobile, shot }) {
  const ev = (f, a) => page.evaluate(f, a);
  check(await ev(() => { for (let k = 0; k < 300; k++) { const n = 1 + k % 6, q = __lab.makeSeq(n, true); if (q.length !== 20 + n) return false; let p = 0, h = 0; for (let i = n; i < q.length; i++) { const a = q[i].p === q[i - n].p, b = q[i].h === q[i - n].h; if (a !== q[i].pm || b !== q[i].hm) return false; p += a; h += b; } if (p !== 6 || h !== 6) return false; } return true; }), '차례: 같은 것이 꼭 6번');
  const tap = (s) => (mobile ? page.locator(s).tap() : s === '#b-pos' ? page.keyboard.press('ArrowLeft') : page.keyboard.press('ArrowRight'));
  await page.click('#b-less'); check(await ev(() => __lab.S.n === 1), '쉽게'); await page.click('#b-more');
  const run = async (wrongs, dual) => {
    let bad = wrongs, shotDone = false; const n = await ev(() => __lab.S.n), total = 20 + n;
    for (let i = 0; i < total; i++) {
      await page.waitForFunction((k) => __lab.S.i >= k || __lab.S.phase === 'done', i); const q = await ev((k) => __lab.S.seq[k], i);
      if (i === 4) { await page.waitForTimeout(90); await shot(dual ? 'dual' : 'open'); shotDone = true; }
      if (i >= n && (q.pm || bad > 0)) { if (!q.pm) bad--; await tap('#b-pos'); }
      if (dual && i >= n && q.hm) await tap('#b-herb');
    }
    await page.waitForFunction(() => __lab.S.phase === 'done'); await page.waitForSelector('#res:not([hidden])'); return shotDone;
  };
  await ev(() => { __lab.S.speed = 4; }); await page.click('#b-go'); await run(1, false); await page.waitForTimeout(200); await shot('result');
  const r = await ev(() => __lab.S.res); check(r.pass && r.r[0].hit >= 5 && r.r[0].wrong >= 1, `결과 ${JSON.stringify(r)}`); check(await ev(() => __lab.S.n === 3), '다음 단계로');
  check(await ev(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['n-back'].best?.n === 2), '기록');
  await page.click('#b-back'); await page.click('#b-less'); await page.click('#b-dual'); await ev(() => { __lab.S.speed = 2.6; }); await page.click('#b-go'); await run(0, true); await page.waitForTimeout(200); await shot('dual-result');
  check(await ev(() => __lab.S.res.r.length === 2 && __lab.S.res.r[1].hit >= 5), '약재도 채점');
  await page.click('#b-next'); check(await ev(() => __lab.S.phase === 'play'), '이어서'); await page.click('#b-stop'); check(await ev(() => __lab.S.phase === 'idle'), '그만하기');
}
