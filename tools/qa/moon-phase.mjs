export async function play({ page, check, shot, mobile }) {
  const get = (f, a) => page.evaluate(f, a), { width: w, height: h } = page.viewportSize();
  await page.waitForTimeout(1600); await shot('today');
  check(await get(() => Math.abs(__lab.S.ms - Date.now()) < 6e4), '오늘로 도착');
  const m0 = await get(() => __lab.S.ms);
  await page.mouse.move(w * .7, h * .35); await page.mouse.down(); await page.mouse.move(w * .7 - 180, h * .35, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1200);
  check((await get(() => __lab.S.ms)) - m0 > 864e5, '끌어서 날짜 이동');
  // 달을 문지르면 빛의 경계가 손을 따라오고, 그동안 물은 그날 만조에 머문다
  const G = await get(() => ({ ...__lab.geo })), m1 = await get(() => __lab.S.ms); await page.mouse.move(G.x - G.r * .4, G.y); await page.mouse.down(); await page.mouse.move(G.x + G.r * .45, G.y, { steps: 10 }); await page.waitForTimeout(900);
  check(await get((m) => { const d = (m - __lab.S.ms) / 864e5; return d > 5 && d < 8; }, m1), '달을 문지르면 달 지름이 반 달이다'); check(await get(() => __lab.S.rub > .6 && __lab.S.level > __lab.S.amp * .85), '문지르는 동안 만조'); await shot('rub'); await page.mouse.up();
  // 물을 두드리면 물결이 번지고, 물이 빠진 갯벌에서는 게가 달아난다
  const seaTap = async (phase) => { await get((p) => { __lab.S.v = 0; __lab.S.to = null; __lab.S.tideT = p; }, phase); await page.waitForTimeout(120); if (mobile) await page.touchscreen.tap(w * .6, G.hor + 80); else await page.mouse.click(w * .6, G.hor + 80); await page.waitForTimeout(250); };
  await page.waitForTimeout(900); await seaTap(Math.PI * .5); check(await get(() => __lab.fx.drops.length > 0), '물결'); await shot('sea'); /* 조금 때는 갯벌이 덜 드러난다. 오늘이 언제든 사리로 옮겨서 본다 (2027년 1월 24일, 보름 이틀 뒤) */ const back = await get(() => { const m = __lab.S.ms; __lab.S.ms = Date.UTC(2027, 0, 24, 3); return m; }); await page.waitForTimeout(2500); await seaTap(Math.PI * 1.5); check(await get(() => __lab.fx.crabs.length > 0), '갯벌의 게'); await get((m) => { __lab.S.ms = m; }, back);
  await page.click('#b-full'); await page.waitForTimeout(3200);
  check(await get(() => __lab.view.lit > .985 && document.querySelector('#name').textContent === '보름달'), '다음 보름'); check(await get(() => __lab.fx.full > .05), '보름의 순간'); await shot('full');
  await page.click('#b-map'); await page.waitForTimeout(700); await shot('names'); await page.click('#b-map'); await page.waitForTimeout(2300); await shot('rabbit'); await page.click('#b-map');
  await page.click('#b-birth'); await page.fill('#b-date', '1995-03-08'); await page.click('#b-go'); await page.waitForTimeout(4300);
  check((await page.textContent('#date-t')).startsWith('1995년 3월 8일'), '그날로 이동'); await shot('birth');
  // 물때: 조금보다 사리의 조차가 커야 한다
  const [sp, ne] = await get(() => { let a = 0, b = 9; for (let i = 0; i < 30; i++) { const x = __lab.info(Date.now() + i * 864e5).amp; a = Math.max(a, x); b = Math.min(b, x); } return [a, b]; });
  check(sp > 3.8 && ne < 1.9, `사리/조금 폭 ${sp} ${ne}`);
  await get(() => __lab.go(Date.UTC(2026, 11, 14, 12), true)); await page.waitForTimeout(600); await shot('crescent');
  await page.click('#b-ecl'); await page.waitForTimeout(2200); await get(() => { __lab.S.to = null; __lab.S.ecl.wait = false; __lab.S.ms = __lab.S.ecl.t; }); await page.waitForTimeout(400); await shot('eclipse');
  check((await page.textContent('#name')) === '붉은 달', '개기월식'); await page.click('#b-today'); await page.waitForTimeout(400);
}
