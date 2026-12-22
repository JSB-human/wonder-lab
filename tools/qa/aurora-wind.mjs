export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => __lab.state), w = mobile ? 390 : 1280; const wait = (t) => page.waitForTimeout(t);
  const f = await page.evaluate(() => ({ q: __lab.kpRaw(400, 5, -5), n: __lab.kpRaw(400, 5, 5), e: [__lab.edge(0), __lab.edge(9)], el: __lab.elevOf(1, 120), hz: __lab.elevOf(Math.acos(6371 / 6491) * 6371, 120), tr: __lab.PLACES.map((p) => p.m) }));
  check(Math.abs(f.q - 2.96) < 0.1 && f.n < 1.2, `Kp 식 ${f.q} ${f.n}`); check(Math.abs(f.e[1] - 48.1) < 0.1, '띠 위도'); check(f.el > 89 && Math.abs(f.hz) < 0.01, `고도각 ${f.el} ${f.hz}`); check(f.tr[0] > 64 && f.tr[0] < 69 && f.tr[4] < 31, `자기위도 ${f.tr}`);
  const lum = () => page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 30; const x = c.getContext('2d'); x.drawImage(document.querySelector('#gl'), 0, 0, 60, 30); const d = x.getImageData(0, 0, 60, 14).data; let g = 0, r = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } return [r, g, b].map((v) => Math.round(v / 840)); });
  // 조용한 밤
  await page.evaluate(() => { __lab.set({ v: 380, n: 4, b: -4, place: 3 }); __lab.look(0, 0.3); }); await wait(1500); await page.click('#b-shot'); await wait(350); check((await S()).got.includes('arc'), `초록 띠 ${JSON.stringify(await S())}`); await shot('arc');
  // 슬라이더로 폭풍
  await page.selectOption('#place', '2'); await page.locator('#b').fill('-12'); await page.locator('#v').fill('520'); await wait(1300); check((await S()).kp > 4, 'Kp 오르지 않음'); await page.mouse.click(w * 0.45, 330); await wait(900); check((await S()).surges >= 1, '부풀지 않음'); await page.click('#b-shot'); await wait(300); check((await S()).got.includes('pink'), '분홍 아랫단'); await shot('pink'); const l1 = await lum();
  await page.evaluate(() => __lab.look(0, 0.12)); await wait(1200); await page.click('#b-shot'); await wait(300); check((await S()).got.includes('lake'), '호수'); await shot('lake');
  await page.evaluate(() => { __lab.set({ v: 640, n: 14, b: -16 }); __lab.look(0.3, 0.75); }); await wait(1800); await page.click('#b-shot'); await wait(300); check((await S()).got.includes('red'), `붉은 윗자락 ${JSON.stringify(await S())}`); await shot('red');
  await page.evaluate(() => { __lab.set({ v: 480, n: 8, b: -9, place: 0 }); __lab.look(0.3, 1.5); }); await wait(1800); await page.click('#b-shot'); await wait(300); check((await S()).got.includes('corona'), `왕관 ${JSON.stringify(await S())}`); await shot('corona');
  await page.selectOption('#place', '4'); await page.evaluate(() => { __lab.set({ v: 880, n: 30, b: -30 }); __lab.look(0, 0.3); }); await wait(1800); await page.click('#b-shot'); await wait(300); let s = await S(); check(s.got.length === 6, `사진 ${s.got}`); await shot('korea');
  const l2 = await page.evaluate(() => { __lab.set({ b: 6, v: 300, n: 2, place: 3 }); }); void l2; await wait(1800); const dark = await lum(); check(l1[1] > dark[1] + 6, `밝기 차이 ${l1} ${dark}`); await page.click('#b-eye');
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['aurora-wind'].best.n === 6), '기록'); if (mobile) { await page.setViewportSize({ width: 320, height: 640 }); await page.evaluate(() => __lab.set({ b: -10, v: 500, n: 8 })); await wait(1200); await shot('320'); }
  s = await S(); console.log(mobile ? 'm' : 'pc', 'ms', s.ms.toFixed(1), 'q', s.q, l1, dark);
}
