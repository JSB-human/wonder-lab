export async function play({ page, check, mobile, shot }) {
  const at = (m, u = 0.3) => page.evaluate(([m, u]) => { const L = window.__lab.L; return [window.__lab.xOf(m), L.line * (1 - u) + L.top * u]; }, [m, u]);
  // 톡 누르면 짧게 노래하고 그친다
  let p = await at(64); await page.mouse.click(...p); await page.waitForTimeout(200); check(await page.evaluate(() => window.__lab.tail > 0 && window.__lab.V.g.gain.value > 0.03), '톡 눌러도 소리 없음'); await page.waitForTimeout(1300); check(await page.evaluate(() => window.__lab.V.g.gain.value < 0.004), '톡 누른 소리가 안 그침');
  p = await at(60); await page.mouse.move(...p); await page.mouse.down(); await page.waitForTimeout(300);
  // 소리의 실제 높이를 스펙트럼으로 잰다
  const meas = () => page.evaluate(async () => { const L = window.__lab, c = L.V.c, a = c.createAnalyser(); a.fftSize = 32768; L.V.g.connect(a); await new Promise((r) => setTimeout(r, 900)); const b = new Float32Array(a.frequencyBinCount); a.getFloatFrequencyData(b); let k = 0; for (let i = 20; i < 3000; i++) if (b[i] > b[k] || !k) k = i; const d = (b[k - 1] - b[k + 1]) / (2 * (b[k - 1] - 2 * b[k] + b[k + 1])); return [(k + d) * c.sampleRate / 32768, L.hz(L.out), L.out]; });
  let f = await meas(); check(Math.abs(1200 * Math.log2(f[0] / f[1])) < 12, '음높이 ' + f); check(Math.abs(f[2] - 60) < 0.1, '도 자리 ' + f[2]);
  p = await at(72); await page.mouse.move(...p, { steps: 8 }); await page.waitForTimeout(150); check(Math.abs(await page.evaluate(() => window.__lab.out) - 72) < 0.1, '막대 쪽이 높은 소리'); await shot('free'); await page.mouse.up();
  // 띠를 따라 아리랑을 끝까지. 손은 일부러 12센트쯤 어긋나게
  await page.click('#songs button >> nth=3'); p = await at(await page.evaluate(() => window.__lab.SONGS[3].notes[0].m)); await page.mouse.move(...p); await page.mouse.down(); let i = -1; const t0 = Date.now(); let half = false;
  while (Date.now() - t0 < 42000) { const s = await page.evaluate(() => ({ i: window.__lab.idx, d: window.__lab.done, h: window.__lab.head, m: window.__lab.SONGS[3].notes[window.__lab.idx]?.m })); if (s.d) break; if (s.i !== i) { i = s.i; await page.mouse.move(...(await at(s.m + 0.12)), { steps: 3 }); } if (!half && s.i > 12) { half = true; await shot('song'); } await page.waitForTimeout(25); }
  await page.waitForTimeout(150); await page.mouse.up(); const e = await page.evaluate(() => window.__lab.mem['아리랑']); check(e >= 6 && e <= 30, '정확도 ' + e); if (!mobile) console.log('  theremin', e, '센트,', ((Date.now() - t0) / 1000).toFixed(1), '초', f.map((v) => v.toFixed(2)).join('/')); check(await page.evaluate(() => window.__lab.opened && window.__lab.open === 1), '막이 안 열림'); await shot('done'); check(/센트/.test(await page.textContent('#say')), '결과 글');
  // 틀린 음에서는 노래가 멈춘다
  await page.click('#songs button >> nth=1'); p = await at(await page.evaluate(() => window.__lab.SONGS[1].notes[0].m + 5)); await page.mouse.move(...p); await page.mouse.down(); await page.waitForTimeout(1700); check(await page.evaluate(() => window.__lab.idx) === 0, '틀린 음인데 나아감'); await shot('off'); await page.mouse.up();
  await page.click('#b-snap'); check(await page.evaluate(() => window.__lab.snap) === 2, '붙잡기'); await page.locator('#tone').fill('80');
  // 글자판
  await page.focus('#stage'); await page.keyboard.down(' '); const n0 = await page.evaluate(() => window.__lab.note); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); const n1 = await page.evaluate(() => [window.__lab.note, window.__lab.hand.on]); await page.keyboard.up('ArrowRight'); await page.keyboard.up(' '); check(n1[0] > n0 + 1 && n1[1], '글자판 ' + n0 + ' ' + n1); check(!(await page.evaluate(() => window.__lab.hand.on)), '소리 그침');
  await page.evaluate(() => localStorage.setItem('wl_theremin-lab', '{"best":{"아리랑":"x"},"snap":9}')); await page.reload(); await page.waitForTimeout(300); check(await page.evaluate(() => window.__lab.snap === 1 && !('아리랑' in window.__lab.mem)), '깨진 저장');
}
