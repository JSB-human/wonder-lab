export async function play({ page, check, mobile, shot }) {
  if (mobile) await page.evaluate(async () => { (await import('../lib/kit.js')).audio.ensure(); }); // 단추를 먼저 눌러 소리 장치가 이미 켜진 경우
  // 음 하나하나의 높이: 자기상관 대신 해당 주파수와 반음 옆의 세기를 비교
  const tune = await page.evaluate(() => {
    const L = window.__lab, sr = 44100, bad = [];
    const pw = (d, f) => { let a = 0, b = 0; const n = Math.min(d.length, 22050); for (let i = 800; i < n; i++) { const w = 2 * Math.PI * f * i / sr, h = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - 800) / (n - 800)); a += d[i] * h * Math.cos(w); b += d[i] * h * Math.sin(w); } return Math.hypot(a, b); };
    for (let m = 0; m < 4; m++) for (const n of [60, 72, 83]) { const d = L.renderNote(m, n, sr), f = 440 * 2 ** ((n - 69) / 12); if (!(pw(d, f) > 4 * pw(d, f * 2 ** (1 / 12)) && pw(d, f) > 4 * pw(d, f * 2 ** (-1 / 12)))) bad.push([m, n]); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); if (pk > 1.001) bad.push(['peak', m, n, pk]); }
    return bad;
  });
  check(!tune.length, `음높이 ${JSON.stringify(tune)}`);
  // 세 악보: 모든 충돌이 16분음표 격자에 맞는지, 소리 크기는 안전한지
  for (let i = 0; i < 3; i++) {
    const r = await page.evaluate(async (i) => { const L = window.__lab; L.load(i); const hs = L.score.feeders.flatMap((f) => L.S.trace(L.score, f.x, f.y, i === 2 ? 5.7 : 14).hits.map((k) => k.t)); const err = Math.max(...hs.map((t) => Math.abs(t / L.h16 - Math.round(t / L.h16)) * L.h16)); return { n: hs.length, err, ...(await L.bounce(9)) }; }, i);
    console.log(`  bounce ${mobile ? 'm' : 'pc'} 악보${i}`, r);
    check(r.err < 0.013, `악보 ${i} 박자 오차 ${r.err}`); check(r.peak < 0.98 && r.rms > 0.02, `악보 ${i} 크기 ${r.peak} ${r.rms}`);
  }
  await page.evaluate(() => window.__lab.load(0)); await page.waitForTimeout(3200);
  await shot('play');
  check(await page.evaluate(() => window.__lab.lit) > 0, '소리가 나도 창문이 켜지지 않음');
  const before = await page.evaluate(() => window.__lab.score.boards.length);
  // 빈 곳에 발판 긋기
  const free = await page.evaluate(() => { const L = window.__lab; for (let y = Math.min(900, L.floor - 80); y > 420; y -= 20) for (let x = -230; x < 200; x += 20) if (L.score.boards.every((b) => L.S.segDist(x, y, b).d > 60 && L.S.segDist(x + 90, y, b).d > 60)) return [L.X(x), L.Y(y), L.X(x + 90), L.Y(y + 12)]; });
  await page.mouse.move(free[0], free[1]); await page.mouse.down(); await page.mouse.move((free[0] + free[2]) / 2, free[1] + 2, { steps: 4 }); await page.mouse.move(free[2], free[3], { steps: 4 });
  await shot('draw'); await page.mouse.up();
  check(await page.evaluate(() => window.__lab.score.boards.length) === before + 1, '발판이 그려지지 않음');
  await page.waitForTimeout(1500);
  check(await page.evaluate(() => window.__lab.audioClock !== null && window.__lab.log.length > 3), '오디오 시계로 연주되지 않음');
  await page.keyboard.press('Delete'); // 고른 발판 지우기 (캔버스 초점)
  await page.locator('#stage').focus(); await page.keyboard.press('Delete');
  check(await page.evaluate(() => window.__lab.score.boards.length) === before, '지우기 실패');
  await page.click('#b-undo'); check(await page.evaluate(() => window.__lab.score.boards.length) === before + 1, '되돌리기 실패');
  // 창문이 다 켜지면 비가 그친다
  await page.evaluate(() => { const L = window.__lab; for (let i = 0; i < 1200 && !L.cleared; i++) L.sing(i % 14, 0.6); }); check(await page.evaluate(() => window.__lab.cleared && window.__lab.lit === 1), '창문을 다 켜도 비가 안 그침'); await page.waitForTimeout(700); await shot('clear');
  // 저장과 링크
  const code = await page.evaluate(() => window.__lab.S.encode(window.__lab.score));
  await page.evaluate((c) => { location.hash = 's=' + c; }, code); await page.reload(); await page.waitForTimeout(500);
  check(await page.evaluate(() => window.__lab.S.encode(window.__lab.score)) === code, '링크로 연 악보가 다름');
  await page.click('#b-sheet'); await page.waitForTimeout(200); await shot('sheet'); await page.click('#b-close');
}
