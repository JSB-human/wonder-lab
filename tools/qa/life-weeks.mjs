export async function play({ page, check, mobile, shot }) {
  // 예전 저장 형식 그대로 읽기
  await page.evaluate(() => localStorage.setItem('wonderlab:life-weeks', JSON.stringify({ dob: '1984-08-20', sex: 'female', basis: '90', layers: { school: true, avg: true, law: false, mine: true }, mine: [{ d: '2015-04-11', label: '첫 가게' }] }))); await page.reload(); await page.waitForTimeout(900); await shot('intro'); await page.waitForFunction(() => !window.__lab.intro, null, { timeout: 7000 });
  const m = await page.evaluate(() => { const { M, weeks } = window.__lab; return { r: M.rows, e: M.example, s: M.sex, mine: M.all.some((a) => a.label === '첫 가게'), t: document.querySelector('#s-weeks').textContent, w: weeks().toLocaleString('ko-KR') }; }); check(m.r === 90 && !m.e && m.s === 'female' && m.mine && m.t === m.w, '예전 저장 ' + JSON.stringify(m)); await page.waitForTimeout(400); await shot('book');
  const pos = (y, w) => page.evaluate(([a, b]) => { const G = window.__lab.G, p = G.at(a, b); return [p.x + G.cw / 2, p.y + G.ch / 2]; }, [y, w]), paint = () => page.evaluate(() => window.__lab.M.paint.reduce((a, b) => a + (b ? 1 : 0), 0));
  // 메모 한 줄
  let [x, y] = await pos(20, 10); await page.mouse.click(x, y); await page.waitForSelector('#memo[open]'); await page.fill('#memo-i', '처음 바다를 본 주'); await shot('memo'); await page.click('#memo button[value=ok]');
  // 손가락으로 눌러도 메모가 열린 채 남는지
  if (mobile) { const [tx, ty] = await pos(8, 30), c = await page.context().newCDPSession(page); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tx, y: ty }] }); await page.waitForTimeout(120); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500); check(await page.evaluate(() => document.querySelector('#memo').open), '손가락으로 연 메모가 닫힘'); await page.click('#memo button[value=no]'); }
  // 색연필로 한 시기 칠하기, 지우개
  await page.click('[data-pen="5"]'); [x, y] = await pos(24, 5); const [x2, y2] = await pos(26, 30); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 6 }); await shot('drag'); await page.mouse.up(); check(await paint() === 130, '칠한 칸 ' + await paint());
  await page.click('[data-pen="rub"]'); await page.mouse.click(x, y); check(await paint() === 129, '지우개'); await page.click('[data-pen="note"]');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:life-weeks'))); check(Object.values(s.notes)[0] === '처음 바다를 본 주' && s.mine.length === 1 && s.paint.length === 1, '저장 ' + JSON.stringify(s));
  await page.focus('#fx'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); check(!(await page.evaluate(() => document.querySelector('#tip').hidden)), '키보드 쪽지'); await page.keyboard.press('Escape');
  for (const k of ['miles', 'count', 'keep', 'set']) { await page.click(`[data-p=${k}]`); await page.waitForTimeout(400); await shot(k); if (k === 'keep') check(!/메모|1984/.test(await page.textContent('#share-p')), '공유 문구'); await page.click('[data-shut]'); }
  await page.reload(); await page.waitForTimeout(300); check(await page.evaluate(() => window.__lab.M.notes.size === 1) && await paint() === 129, '다시 열기'); await page.mouse.click(mobile ? 200 : 500, 300); await page.waitForTimeout(300);
}
