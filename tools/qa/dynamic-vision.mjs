export async function play({ page, check, mobile, shot }) {
  const ev = (f, a) => page.evaluate(f, a), S = () => ev(() => ({ phase: __lab.S.phase, lv: __lab.S.lv, miss: __lab.S.miss, ans: __lab.S.last?.answer }));
  check(await ev(() => __lab.LV.every((l, i, a) => !i || l.sec < a[i - 1].sec)), '갈수록 빨라짐');
  await ev(() => { __lab.S.speed = 2.4; }); await page.click('#b-go');
  const type = async (s) => { for (const c of s) { if (mobile) await page.locator('#keys button', { hasText: c }).tap(); else await page.keyboard.press(c); } };
  const round = async (right, tag) => {
    await page.waitForFunction(() => __lab.S.phase === 'pass'); if (tag) { await page.waitForFunction(() => __lab.S.train.dist > __lab.W * .5 + (__lab.S.train.tgt + .5) * __lab.G.L - 40); await shot(tag); }
    if (tag === 'pass') { const [a, b] = await ev(async () => { const T = __lab.S.train, a = T.dist, t = performance.now(); await new Promise((r) => setTimeout(r, 200)); return [T.dist - a, Math.abs(T.v) * (performance.now() - t) / 1000]; }); check(Math.abs(a - b) < b * .25, `실제 시각대로 이동 ${a | 0}/${b | 0}`); }
    await page.waitForFunction(() => __lab.S.phase === 'ask'); const a = (await S()).ans; await type(right ? a : String((+a + 1) % 10 ** a.length).padStart(a.length, '1')); await page.waitForFunction(() => __lab.S.phase !== 'ask');
  };
  await round(true, 'pass'); check((await S()).lv === 1, '맞히면 다음 기차'); await page.waitForTimeout(200); await shot('right');
  await ev(() => { __lab.S.lv = 5; }); await round(true, 'decoy'); check((await S()).lv === 6, '노란 판만');
  for (let i = 0; i < 3; i++) await round(false, i ? '' : ''); await page.waitForSelector('#res:not([hidden])'); await page.waitForTimeout(500); await shot('ticket');
  check((await S()).miss === 3, '세 번 놓치면 끝'); check(await ev(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['dynamic-vision'].best?.trains === 6), '기록');
  await page.click('#b-again'); check((await S()).lv === 0 && (await S()).phase === 'wait', '다시');
}
