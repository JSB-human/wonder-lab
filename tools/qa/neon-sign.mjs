export async function play({ page, check, mobile, shot }) {
  const at = (i) => page.evaluate((i) => { const q = window.__lab.G.find((z) => z.i === i); return [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, q.x0, q.x1, q.y0, q.y1]; }, i), S = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__lab.S)));
  const tap = async (p) => (mobile ? page.touchscreen.tap(p[0], p[1]) : page.mouse.click(p[0], p[1]));
  await page.waitForTimeout(900); check(await page.evaluate(() => window.__lab.G.every((q) => q.lv > 0.9)), '불이 다 안 켜짐');
  // 화면에서 실제 빛깔 확인: 주홍 관 둘레는 붉다
  const lum = async () => { const b = await page.screenshot(); return page.evaluate(async (s) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const k = im.width / innerWidth, q = window.__lab.G.find((z) => z.i === 0), d = x.getImageData(q.x0 * k, q.y0 * k, (q.x1 - q.x0) * k, (q.y1 - q.y0) * k).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let z = 0; z < 3; z++) a[z] += d[i + z]; return a.map((v) => Math.round(v / d.length * 4)); }, b.toString('base64')); };
  const on = await lum(); check(on[0] > on[2] * 1.6 && on[0] > 90, '주홍 빛 ' + on);
  await page.click('#b-power'); await page.waitForTimeout(700); const off = await lum(); check(off[0] < on[0] * 0.72, '꺼도 밝음 ' + off); await shot('off'); await page.click('#b-power'); await page.waitForTimeout(1900);
  // 글자 하나만 파랑, 접촉 불량
  await tap(await at(1)); check(await page.evaluate(() => window.__lab.sel) !== null, '글자 고르기'); await page.click('#gas button >> nth=5'); let s = await S(); check(s.c[1] === 5 && s.c[0] === 0, '한 글자 빛깔 ' + s.c); await page.click('#b-more'); await page.click('#b-bad'); s = await S(); check(s.bad.includes(1), '접촉 불량'); await page.click('#b-bad'); await page.click('#b-more');
  // 모든 한글 음절이 구부려지는가 + 간판이 화면 안에 있는가
  check(await page.evaluate(() => { for (let k = 0; k < 11172; k += 7) { const g = window.__lab.glyph(String.fromCharCode(0xac00 + k)); if (!g.paths.length || g.paths.some((q) => (q.p || [q.o]).flat().some((v) => !(v >= -0.1 && v <= 1.1)))) return false; } return true; }), '음절 모양');
  await page.fill('#text', '값진 뷁 읽다 COFFEE 24'); await page.waitForTimeout(900); check(await page.evaluate(() => window.__lab.G.every((q) => q.x0 > 0 && q.x1 < innerWidth && q.y0 > 40 && q.y1 < window.__lab.L.gy)), '간판이 넘침'); await shot('text');
  // 주문 하나를 끝낸다
  await page.click('#b-order'); await page.fill('#text', '국수'); await tap([await page.evaluate(() => innerWidth / 2), await page.evaluate(() => window.__lab.L.gy + 6)]); await page.click('#gas button >> nth=6'); await page.click('#icons button >> nth=5'); await page.waitForTimeout(1300); await shot('order');
  check((await S()).done.includes(0), '주문 완료'); check(await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['neon-sign'].best.jobs === 1), '기록');
  // 링크
  const url = await page.evaluate(() => { let u; window.WonderLab.share = (o) => { u = o.url; }; document.querySelector('#b-link').click(); return u; }); await page.goto(url.replace(/#/, '?x=1#')); await page.waitForTimeout(500); check((await S()).t === '국수' && (await S()).i === 5, '링크 복원');
  await page.evaluate(() => localStorage.setItem('wl_neon-sign', '{"t":3,"c":"x","bad":{}}')); await page.goto(page.url().split(/[?#]/)[0]); await page.waitForTimeout(400); check((await S()).t === '골목 식당', '깨진 저장');
}
