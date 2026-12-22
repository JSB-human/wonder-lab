export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state), wait = (t) => page.waitForTimeout(t), w = mobile ? 390 : 1280;
  const p = await page.evaluate(() => ({ c: __lab.CS, r: [__lab.strikeR(3), __lab.strikeR(10), __lab.strikeR(100)] })); check(Math.abs(p.c - 345.8) < 0.5, `소리 속도 ${p.c}`); check(Math.abs(p.r[0] - 20.4) < 0.5 && Math.abs(p.r[1] - 44.7) < 0.3 && Math.abs(p.r[2] - 199.5) < 1, `건너뛰는 거리 ${p.r}`);
  // 눌러서 번개 → 거리만큼 늦게 천둥
  const hy = await page.evaluate(() => __lab.hy()); await page.mouse.click(w * 0.62, hy + 14); await wait(290); await shot('bolt'); let s = await S(); check(s.pend === 1 || s.bolts > 0, '번개 안 침'); const b = await page.evaluate(() => { const b = __lab.tap({ x: innerWidth * 0.4, y: __lab.hy() + 60 }); return { d: b.dist, a: b.arr }; }); check(b.a >= b.d / p.c - 0.01 && b.a < b.d / p.c + 0.12, `도착 ${b.a} ${b.d / p.c}`); await wait(250); await shot('near');
  // 다섯 번 재기
  await page.click('#b-go'); await page.evaluate(() => __lab.fast([1500, 1100, 800, 600, 420])); for (let i = 0; i < 5; i++) { await page.waitForFunction(() => __lab.state.rd.st === 'count', null, { timeout: 9000 }); if (i === 0) { await wait(90); await shot('count'); } await page.evaluate((k) => new Promise((ok) => { const f = () => { if (__lab.state.rd.t < __lab.state.rd.arr) return requestAnimationFrame(f); if (k) document.querySelector('#b-go').click(); else document.querySelector('#ov').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); ok(); }; f(); }), i % 2); await wait(120); s = await S(); check(s.rd.res.length === i + 1 && s.rd.res[i].err < 60, `재기 ${i} ${JSON.stringify(s.rd.res[i])}`); if (i === 1) await shot('result'); if (i < 4) { check(s.rd.st === 'show', `상태 ${s.rd.st}`); await page.click('#b-go'); } }
  await wait(2800); s = await S(); check(s.rd.st === 'end' && s.best.err === s.rd.avg, '기록'); await shot('end');
  // 피뢰침: 처음엔 위험, 잘 세우면 모두 막는다
  await page.click('#b-mode'); await wait(300); s = await S(); check(s.risk.length > 0, '처음부터 안전'); await shot('rods');
  const h = await page.evaluate(() => { const r = __lab.state.rods[0]; return [__lab.nx(r.x), __lab.ny(0) + 44]; }); await page.mouse.move(...h); await page.mouse.down(); await page.mouse.move(h[0] + 20, h[1], { steps: 3 }); await page.mouse.up(); check(Math.abs((await S()).rods[0].x - s.rods[0].x) > 2, '피뢰침 끌기');
  await page.evaluate((m) => __lab.place(m ? [{ x: -33, h: 21 }, { x: 30, h: 24 }] : [{ x: -34, h: 26 }, { x: 18, h: 14 }, { x: 57, h: 20 }]), mobile); s = await S(); check(!s.risk.length, `남은 위험 ${s.risk}`);
  // 표준 식대로라면 세기가 센 번개는 피뢰침이, 약한 번개는 빈틈이 맞는다
  const st = await page.evaluate(() => { const n = { big: 0, small: 0 }; for (const [k, I] of [['big', 60], ['small', 3]]) for (let i = 0; i < 400; i++) { const d = __lab.descend((Math.random() * 2 - 1) * 60, I); if (d.to.obj !== undefined) n[k]++; } return n; }); check(st.big === 0 && st.small > 0, `전류별 ${JSON.stringify(st)}`);
  await page.click('#b-go'); await wait(1450); await shot('storm'); await page.waitForFunction(() => __lab.state.war.end, null, { timeout: 16000 }); s = await S(); check(s.war.n === 10 && s.war.saved + s.war.lost.length === 10, `열 번 ${JSON.stringify(s.war)}`); if (!s.war.lost.length && !s.risk.length) check(s.best.rod === s.total, '피뢰침 기록'); await shot('saved');
  if (mobile) { await page.setViewportSize({ width: 320, height: 640 }); await wait(400); await shot('320'); }
  console.log(mobile ? 'm' : 'pc', 'ms', s.ms.toFixed(1), JSON.stringify(s.best), JSON.stringify(st), s.war.lost);
}
