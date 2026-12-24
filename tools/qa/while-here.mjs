export async function play({ page, check, mobile, shot }) {
  const s = () => page.evaluate(() => window.__lab.s), read = (v) => parseFloat(v.replace(/,/g, ''));
  await page.waitForTimeout(1400); let a = await s(); check(a.names[0] === '내 심장이 뛴 횟수' && a.one === !!mobile && a.names.length === (mobile ? 1 : 3), `첫 안내판 ${a.names[0]}`);
  check(Math.abs(read(a.vals[2]) / (a.t * 330e9 / 86400) - 1) < 0.02, '세포 수 계산');
  // 줄을 눌러 승차권, 심박수 바꾸기
  const box = async () => { const b = await page.locator('#stage').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }; if (mobile) await page.click('#open-ticket'); await page.click('[data-bpm="5"]'); await page.click('[data-bpm="5"]'); check((await s()).bpm === 80, '심박수'); check((await page.textContent('#t-rate')).includes('80'), '승차권 값'); await shot('ticket'); if (mobile) await page.click('#t-close');
  // 심장을 맥박처럼 두드리면 그 빠르기가 심박수가 된다
  { const [x, y] = await box(); for (let i = 0; i < 5; i++) { await page.mouse.click(x, y); await page.waitForTimeout(560); } const b = (await s()).bpm; check(b !== 80 && b > 75 && b < 125, `두드린 맥박 ${b}`); await shot('heart'); }
  // 라면이 쌓이고, 손으로 헤집고, 가득 차면 열차가 실어 간다
  await page.click('[data-group=korea]'); await page.click('[data-row="3"]'); await page.waitForFunction(() => window.__lab.s.stage.items > 4, null, { timeout: 6000 });
  { const [x, y] = await box(), n = (await s()).stage.items; await page.mouse.click(x, y); check((await s()).stage.items >= n, '건드리면 떨어짐'); }
  await page.click('[data-offset="31536000"]'); await page.waitForFunction(() => window.__lab.s.stage.train, null, { timeout: 9000 }); await page.waitForTimeout(700); await shot('load');
  await page.waitForFunction(() => !window.__lab.s.stage.train && window.__lab.s.stage.fill < 0.5, null, { timeout: 7000 }); await page.click('[data-offset="0"]'); await page.click('[data-row="0"]');
  // 행선지마다 글자판이 바뀐다
  for (const [g, name] of [['korea', '한국에서 태어난 아기'], ['earth', '세계에서 태어난 아기'], ['space', '지구가 태양 둘레를 달린 거리'], ['korea', '한국에서 태어난 아기']]) {
    await page.click(`[data-group=${g}]`); if (g === 'earth') { await page.waitForTimeout(700); await shot('train'); }
    await page.waitForFunction((n) => window.__lab.s.names[0] === n, name);
  }
  // 2분 넘게 머문 것으로: 아기 한 명, 안내 방송, 등
  await page.evaluate(() => window.__lab.skip(125)); await page.waitForFunction(() => window.__lab.s.births === 1); await page.waitForTimeout(700); check((await page.textContent('#log-list')).includes('아기 한 명'), '지나간 순간 기록'); await shot('birth');
  // 더 머문다면
  await page.click('[data-offset="86400"]'); await page.waitForTimeout(1700); a = await s(); check(a.stay === '1일 0시간' && Math.abs(read(a.shown[0]) - 697) <= 1, `하루 뒤 ${a.stay} ${a.shown[0]}`); await page.click('[data-offset="0"]');
  // 멈춤
  await page.click('#btn-pause'); const p = (await s()).t; await page.waitForTimeout(400); check((await s()).t === p, '멈춤'); await page.click('#btn-pause');
  // 역무실: 출처로 바로 가기, 처음부터, 기록
  if (mobile) await page.click('#open-ticket');
  await page.click('#t-src'); await page.waitForTimeout(200); check(await page.locator('#src-krBirth').isVisible(), '출처로 이동'); await shot('source');
  await page.evaluate(() => { document.querySelector('#office').scrollTop = 0; }); await page.click('#btn-reset'); check((await s()).t < 2, '처음부터');
  const best = await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['while-here'].best.sec); check(best >= 125, `기록 ${best}`);
  if (mobile) for (const [w, h, tag] of [[320, 640, '320'], [844, 390, 'land']]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(600); await shot(tag);
    check(await page.evaluate((W) => { const r = document.querySelector('.deck').getBoundingClientRect(), b = document.querySelector('#board').getBoundingClientRect(); return innerWidth === W && r.right <= W && b.bottom <= r.top + 1; }, w), `${tag} 배치`);
  }
}
