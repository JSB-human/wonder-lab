export async function play({ page, check, mobile, shot }) {
  const s = () => page.evaluate(() => window.__lab.s), done = () => page.waitForFunction(() => window.__lab.s.phase === 'done');
  const SECRET = 'Zq7!후추mW4x#R9tK', sent = []; page.on('request', (r) => sent.push(r.url() + (r.postData() || '')));
  const title0 = await page.evaluate(() => document.querySelector('.plate').getBoundingClientRect().top);
  check(await page.isDisabled('#go'), '빈 칸이면 도둑을 부를 수 없음');
  // 손대기 전: 예시로 도둑이 먼저 일하고, 빗장을 치면 제자리로 돌아온다
  await page.waitForFunction(() => window.__lab.s.demo && window.__lab.s.phase === 'run'); check(await page.inputValue('#pw') === '', '예시는 입력칸을 채우지 않음'); await done(); { const weak = (await s()).time === '1초도 안 돼요'; await page.waitForFunction((w) => (w ? window.__lab.s.open > 0.9 : window.__lab.s.settled && window.__lab.s.bolts === 10), weak); check((await s()).demo, `예시 결과대로 문이 움직임 ${(await s()).time}`); } await shot('demo');
  // 직접 쓰면 빗장이 걸리고, 가려진 동안에는 화면 어디에도 글자가 안 나온다
  await page.click('#pw'); await page.keyboard.type('Zq7!mW4xRt9#', { delay: 15 }); await page.waitForFunction(() => window.__lab.s.bolts >= 8); check((await s()).phase === 'idle' && !(await s()).playing, '쓰기 시작하면 예시가 멈춤');
  await page.fill('#pw', SECRET); await page.press('#pw', 'Enter'); await page.waitForTimeout(1500); check((await s()).phase === 'run', '엔터로 도둑 부르기'); await shot('run'); await done();
  await page.click('#open-why'); await page.waitForTimeout(250); const text = await page.evaluate(() => document.body.innerText + JSON.stringify({ ...localStorage }) + location.href + document.title + JSON.stringify(history.state)); check(!text.includes('Zq7') && !text.includes('후추'), '가린 값이 화면·저장소·주소에 없음'); await shot('why'); await page.click('#why [data-close]');
  await page.waitForFunction(() => window.__lab.s.settled); check((await s()).open < 0.05 && (await s()).bolts >= 8, `강하면 버팀 ${JSON.stringify(await s())}`);
  // 약한 예시는 문이 열린다. 순서대로 흔한 비밀번호에서 잡힌다
  await page.click('[data-example="qwer1234"]'); await done(); let v = await s(); check(v.steps[0] === 'is-hit' && v.steps[3] === '', '흔한 비밀번호에서 잡힘'); await page.waitForFunction(() => window.__lab.s.open > 0.9); await page.waitForTimeout(500); await shot('open'); check(v.time === '1초도 안 돼요', `시간 ${v.time}`);
  await page.selectOption('#scen', '0'); check((await s()).time === '17분', `제한 있는 로그인 창 ${(await s()).time}`);
  await page.selectOption('#scen', '3'); await page.click('#open-why'); await page.click('[data-gpus="100"]'); check(await page.getAttribute('[data-gpus="100"]', 'aria-checked') === 'true', 'GPU 수'); await page.click('#why [data-close]');
  // 예시 뒤에 직접 쓰면 다시 가려진다. 결과 건너뛰기
  await page.click('#pw'); await page.keyboard.type('x'); check(await page.getAttribute('#pw', 'type') === 'password', '직접 쓰면 다시 가림'); await page.click('#go'); await page.click('#go'); check((await s()).phase === 'done', '바로 결과 보기');
  // 빈 칸으로 두면 도둑이 문 옆에서 엿보고, 문을 치면 숨는다
  await page.fill('#pw', ''); await page.evaluate(() => document.activeElement.blur()); await page.waitForFunction(() => window.__lab.s.peek > 0.8, null, { timeout: 9000 }); { const b = await page.locator('#hole').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.3); } await page.waitForFunction(() => window.__lab.s.peek < 0.1); check(true, '엿보던 도둑이 숨음');
  // 열쇠공
  await page.click('#open-smith'); const a = await page.textContent('#pp-keys'); await page.click('#pp-new'); const b = await page.textContent('#pp-keys'); check(a !== b && b.split('-').length === 6, '낱말 열쇠 새로 뽑기'); await page.fill('#pp-count', '8'); check((await page.textContent('#pp-keys')).split('-').length === 8, '낱말 수'); await shot('smith'); await page.click('#pp-test'); await done(); await page.waitForFunction(() => window.__lab.s.bolts === 10); check((await s()).open < 0.05, '낱말 열쇠 8개는 버팀');
  check(!sent.some((u) => /Zq7|qwer1234/.test(decodeURIComponent(u))), '입력값을 보내지 않음'); check(Math.abs(title0 - await page.evaluate(() => document.querySelector('.plate').getBoundingClientRect().top)) < 1, '배치가 밀리지 않음');
  if (mobile) for (const [w, h, tag] of [[320, 640, '320'], [844, 390, 'land']]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); await shot(tag); check(await page.evaluate((W) => { const r = document.querySelector('#go').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth && innerWidth === W; }, w), `${tag} 조작부가 화면 안`); }
}
