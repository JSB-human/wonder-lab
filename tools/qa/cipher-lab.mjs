export async function play({ page, check, mobile, shot }) {
  const s = () => page.evaluate(() => window.__lab.s);
  const box = await page.locator('#wheel').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2, R = box.width * 0.28;
  if (!mobile) { await page.mouse.move(cx, cy - R); await page.mouse.down(); for (let i = 1; i <= 12; i++) { const a = -Math.PI / 2 + ((7 * 2 * Math.PI) / 26) * (i / 12); await page.mouse.move(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } await page.waitForTimeout(140); await page.mouse.up(); check((await s()).k === 7, `원판 끌기 (${(await s()).k})`); }
  else for (let i = 0; i < 7; i++) await page.click('#w-r');
  await page.waitForFunction(() => window.__lab.s.right); await page.waitForTimeout(450); await shot('one');
  await page.click('#acts .k-btn--go'); check((await s()).view === 1, '2호로 이동'); await page.click('#acts .k-btn--go'); await page.waitForTimeout(1600); check((await s()).playing, '모스 재생'); await shot('two');
  await page.fill('#ans', '기타'); await page.press('#ans', 'Enter'); check(!(await s()).right, '오답 거절'); await page.fill('#ans', '기차'); await page.press('#ans', 'Enter'); check((await s()).right, '정답 인정');
  await page.click('#acts .k-btn--go'); await page.waitForTimeout(200); await page.focus('#key');
  for (const ch of ['---', '-.-']) { for (const c of ch) { await page.keyboard.down('Space'); await page.waitForTimeout(c === '-' ? 360 : 80); await page.keyboard.up('Space'); await page.waitForTimeout(70); } if (ch === '---') await shot('key'); await page.waitForTimeout(700); }
  check((await s()).right, `전건 송신 ${(await s()).text}`);
  await page.click('#acts .k-btn--go'); await page.click('#w-f'); await page.click('#w-l'); await page.waitForFunction(() => window.__lab.s.right); await page.waitForTimeout(400); await shot('mirror');
  await page.click('#acts .k-btn--go'); await page.waitForTimeout(150); await shot('punch'); await page.fill('#ans', 'snow'); await page.press('#ans', 'Enter'); check((await s()).solved.length === 5, '다섯 사건 해결');
  const bad = await page.evaluate(() => ['눈이 온다', '학교 앞 닭', '의자와 왜', '값을 읽다', 'HELLO 12'].filter((t) => { const l = /[A-Z]/.test(t) ? 'en' : 'ko'; return window.__lab.fromMorse(window.__lab.toMorse(t), l) !== t; }));
  check(!bad.length, `모스 왕복 ${bad}`);
  await page.click('.tab--tool'); await page.waitForTimeout(200); await shot('tool'); await page.click('[data-m=binary]'); await page.click('#b-swap'); check((await s()).out === '눈이 온다', '2진수 왕복');
  await page.click('[data-m=caesar]'); check((await s()).out.startsWith('KHOOR'), '카이사르'); await shot('caesar'); await page.click('#w-r'); check((await s()).out.startsWith('LIPPS'), '원판과 밀기 연동'); await page.click('#b-brute'); check((await s()).out.split('\n').length === 25, '25가지');
}
