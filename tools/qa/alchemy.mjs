export async function play({ page, check, mobile, shot }) {
  // 예전 저장 형식을 그대로 읽는지
  await page.evaluate(() => localStorage.setItem('wonderlab:alchemy', JSON.stringify({ v: 1, found: ['물', '불', '흙', '바람', '증기', '진흙', '없는것'], board: [{ n: '물', x: 0.2, y: 0.3 }], hints: 2, startedAt: 5 }))); await page.reload(); await page.waitForTimeout(700);
  check(await page.evaluate(() => window.__lab.found) === 6, '예전 저장 읽기');
  const put = async (n) => { await page.click(`#cards .pae[data-name="${n}"]`); await page.waitForTimeout(330); };
  const idle = () => page.waitForFunction(() => !window.__lab.busy, null, { timeout: 5000 });
  await put('흙'); check(await page.evaluate(() => window.__lab.held) === '흙', '들고 있는 패'); await shot('hold'); await put('불'); await page.waitForFunction(() => window.__lab.phase === 'cook'); await page.waitForTimeout(500); await shot('cook'); await page.waitForFunction(() => !document.querySelector('#out').hidden); await page.waitForTimeout(260); await shot('burst');
  const r = await page.evaluate(() => ({ n: document.querySelector('#out-name').textContent, f: window.__lab.found, s: JSON.parse(localStorage.getItem('wonderlab:alchemy')), b: JSON.parse(localStorage.getItem('wonderlab:v1')).alchemy.best })); check(r.f === 7 && r.s.found.includes(r.n) && r.s.hints === 2 && r.s.board.length === 1 && r.b.found === 7, '새 패 ' + JSON.stringify(r)); await idle(); await page.waitForTimeout(500); await shot('new');
  await put('불'); await put('흙'); await idle(); check(await page.evaluate(() => window.__lab.found) === 7 && /이미/.test(await page.textContent('#note')), '아는 조합'); check(!!(await page.evaluate(() => window.__lab.fig)), '큰 그림');
  await put('불'); await put('증기'); await page.waitForFunction(() => window.__lab.phase === 'open'); await page.waitForTimeout(330); await shot('fail'); await idle(); check(await page.evaluate(() => window.__lab.found) === 7, '헛수고');
  // 솥을 저으면 물이 돌고, 불을 두드리면 살아나고, 창을 두드리면 밤이 된다. 아궁이 앞 그림도 뛴다
  const L = await page.evaluate(() => ({ ...window.__lab.L }));
  await page.waitForFunction(() => window.__lab.ball, null, { timeout: 8000 }); await page.waitForTimeout(2600); await page.mouse.click(L.cx, L.sh * 0.3); await page.waitForTimeout(200); await shot('party'); // 일곱 장이 되면 저절로 잔치
  await put('불'); await page.waitForFunction(() => window.__lab.held && !window.__lab.busy); await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.__lab.ball);
  await page.mouse.move(L.cx - L.wrx * 0.6, L.wy); await page.mouse.down(); for (let i = 0; i <= 16; i++) { const t = Math.PI * (1 + i / 5); await page.mouse.move(L.cx + Math.cos(t) * L.wrx * 0.6, L.wy + Math.sin(t) * L.wry * 0.6); await page.waitForTimeout(16); } check(Math.abs(await page.evaluate(() => window.__lab.whirl)) > 1, '젓기'); await shot('stir'); await page.mouse.up();
  await page.mouse.click(L.hole.x, Math.min(L.hole.y, L.sh - 34)); check(await page.evaluate(() => window.__lab.stoke) > 0.2, '불 살리기');
  await page.mouse.click(L.win.x + L.win.w / 2, L.win.y + L.win.h / 2); check(await page.evaluate(() => window.__lab.night), '밤'); await page.waitForTimeout(500); await shot('night'); await page.mouse.click(L.win.x + L.win.w / 2, L.win.y + L.win.h / 2);
  const pals = await page.evaluate(() => window.__lab.pals); check(pals.length >= 6 && pals.includes(r.n), '아궁이 앞 그림 ' + pals);
  // 다 모은 도감과 넘기기
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('wonderlab:alchemy')); s.found = window.ALCHEMY_DATA.E.map((e) => e[0]).filter((n, i) => i < 4 || i % 7); localStorage.setItem('wonderlab:alchemy', JSON.stringify(s)); }); await page.reload(); await page.waitForTimeout(1500); await shot('many');
  await page.click('#b-book'); await page.click('#pg-next'); await page.waitForTimeout(300); await shot('turn'); await page.waitForFunction(() => !window.__lab.turning); await page.click('#pages .slot[data-name] >> nth=5'); await page.waitForTimeout(700); await shot('book'); check(await page.evaluate(() => window.__lab.at) === (mobile ? 1 : 2), '책장'); check((await page.textContent('#info')).length > 20, '설명 없음'); await page.click('#book-x');
}
