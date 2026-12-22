export async function play({ page, check, mobile, shot }) {
  const r = await page.evaluate(async () => {
    const L = window.__lab, N = 512, y = Array.from({ length: N }, (_, i) => 0.7 * Math.sin(6.283185307 * i / N + 0.4) + 0.3 * Math.sin(6.283185307 * 5 * i / N - 1.1)), a = L.analyse(y), out = { an: [a.amp[0], a.amp[4], a.ph[0], a.ph[4], a.amp[2]], lv: [] };
    for (let p = 0; p < L.PRE.length; p++) { L.preset(p); const o = new OfflineAudioContext(1, 22050, 44100), s = o.createOscillator(), g = o.createGain(); s.setPeriodicWave(L.waveOf(o)); s.frequency.value = 220; g.gain.value = L.norm().g; s.connect(g).connect(o.destination); s.start(); const d = (await o.startRendering()).getChannelData(0); let pk = 0, e = 0; for (const v of d) { pk = Math.max(pk, Math.abs(v)); e += v * v; } let err = 0; for (let i = 0; i < 400; i++) err = Math.max(err, Math.abs(d[i] - L.norm().g * L.at(L.st.amp, L.st.ph, 6.283185307 * 220 * i / 44100, L.st.n))); out.lv.push([L.PRE[p][0], +pk.toFixed(2), +Math.sqrt(e / d.length).toFixed(3), +err.toFixed(3)]); }
    L.preset(1); return out;
  });
  if (!mobile) console.log('  wave', JSON.stringify(r));
  check(Math.abs(r.an[0] - 0.7) < 1e-4 && Math.abs(r.an[1] - 0.3) < 1e-4 && Math.abs(r.an[2] - 0.4) < 1e-3 && Math.abs(r.an[3] + 1.1) < 1e-3 && r.an[4] < 1e-4, '분해 계산 ' + r.an);
  check(r.lv.every(([, p, q, e]) => p < 0.6 && q > 0.05 && e < 0.06), '소리 ' + JSON.stringify(r.lv)); // 화면 식과 실제 소리의 표본이 같은지
  await page.waitForTimeout(500); await shot('square');
  // 손으로 그리기
  await page.click('#b-draw'); const b = await page.locator('#scope').boundingBox(), X = (u) => b.x + b.width * (mobile ? 0.05 + u * 0.9 : 0.12 + u * 0.76), Y = (v) => b.y + b.height * (0.54 - v * 0.36);
  const f = (u) => (u < 0.3 ? u / 0.3 : u < 0.5 ? 0.35 : u < 0.8 ? -0.7 : -0.7 + (u - 0.8) * 3.4); await page.mouse.move(X(0), Y(0)); await page.mouse.down(); for (let i = 1; i <= 40; i++) await page.mouse.move(X(i / 40), Y(f(i / 40))); await shot('drawing'); await page.mouse.up();
  await page.waitForTimeout(900); await shot('building'); await page.waitForTimeout(2300);
  check(await page.evaluate(() => !window.__lab.building && window.__lab.st.n === 32 && window.__lab.errOf() < 0.15), '그린 파형 재현 실패'); check(await page.evaluate(() => window.__lab.on), '소리 자동 시작 실패'); await shot('drawn');
  // 재생 중인 소리의 배음 비율이 막대와 맞는지
  await page.click('#pre .k-btn >> nth=2'); await page.waitForTimeout(1100); const s = await page.evaluate(() => window.__lab.spec()); const d = s.map((v, i) => v - s[0] + 20 * Math.log10(i + 1)); check(Math.max(...d.map(Math.abs)) < 2, '톱니파 배음 ' + d.map((v) => v.toFixed(1)));
  // 맞추기
  await page.click('#b-game'); await page.waitForTimeout(400); await shot('game'); const bb = await page.locator('#bars').boundingBox(), t = await page.evaluate(() => window.__lab.game.amp[2]); await page.mouse.click(bb.x + bb.width * 2.5 / 32, bb.y + bb.height - 20 - t * (bb.height - 32)); await page.waitForTimeout(200); check(await page.evaluate(() => window.__lab.game.won), '맞추기 판정 실패'); check(await page.evaluate(() => localStorage.getItem('wl_wave_stage') === '1'), '단계 저장 실패');
  await page.click('#b-game'); await page.click('#b-sound'); const e = await page.evaluate(() => { const a = window.__lab.encode(); return window.__lab.decode(a) && window.__lab.encode() === a; }); check(e, '링크 왕복 실패');
}
