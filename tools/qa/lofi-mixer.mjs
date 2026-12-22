export async function play({ page, check, mobile, shot }) {
  const tap = async (k) => { const p = await page.evaluate((k) => window.__lab.spot(k), k); if (mobile) await page.touchscreen.tap(...p); else await page.mouse.click(...p); }, mix = () => page.evaluate(() => ({ ...window.__lab.mix }));
  await tap('music'); await page.waitForTimeout(300); let m = await mix(); check(m.music > 0 && !(await page.evaluate(() => window.__lab.first)), '첫 터치는 소리만 켠다');
  // 모든 물건을 켜고 채널마다 실제로 소리가 나는지 잰다
  for (const k of ['cat', 'kettle', 'fan', 'bell']) { await tap(k); await page.waitForTimeout(mobile ? 60 : 40); } m = await mix(); check(['cat', 'kettle', 'fan', 'bell'].every((k) => m[k] > 0), '물건 켜기 ' + JSON.stringify(m));
  const lv = await page.evaluate(async () => { const L = window.__lab, c = L.audio.ctx, an = {}, pk = {}, rms = {}; for (const k of [...L.CH, 'all']) { const a = (an[k] = c.createAnalyser()); a.fftSize = 8192; (k === 'all' ? L.audio.master : L.ch[k]).connect(a); pk[k] = 0; rms[k] = 0; } const b = new Float32Array(8192); for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 120)); for (const k in an) { an[k].getFloatTimeDomainData(b); let s = 0; for (const v of b) { pk[k] = Math.max(pk[k], Math.abs(v)); s += v * v; } rms[k] = Math.max(rms[k], Math.sqrt(s / 8192)); } } return Object.fromEntries(Object.keys(an).map((k) => [k, [+rms[k].toFixed(4), +pk[k].toFixed(3)]])); });
  if (!mobile) console.log('  lofi', JSON.stringify(lv)); check(Object.entries(lv).every(([k, v]) => v[0] > 0.002), '안 들리는 소리 ' + JSON.stringify(lv)); check(lv.all[1] < 1.6 && lv.all[0] < 0.4, '너무 큼 ' + lv.all); await shot('all');
  // 박자가 고르게 예약되는지 (스윙은 번갈아 나온다)
  const d = await page.evaluate(() => { const L = window.__lab, t = L.log.slice(-17), s = 60 / L.DISCS[L.disc].bpm / 4; return [t.length, Math.max(...t.slice(2).map((v, i) => Math.abs(v - t[i] - 2 * s)))]; }); check(d[0] > 12 && d[1] < 0.001, '박자 ' + d);
  // 끌어서 크기, 끄기, 등불
  await page.waitForTimeout(100); const p = await page.evaluate(() => window.__lab.spot('music')); await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move(p[0], p[1] - 60, { steps: 6 }); await shot('drag'); await page.mouse.up(); const m2 = await mix(); check(m2.music > m.music + 0.2, '끌어서 키우기 ' + m2.music); await tap('fan'); check((await mix()).fan === 0, '끄기');
  await page.click('#b-disc'); check(await page.evaluate(() => window.__lab.disc) === 1, '판 바꾸기'); await page.click('#sets button >> nth=1'); m = await mix(); check(m.music === 0 && m.cat === 0.5, '섞어 둔 방'); await page.waitForTimeout(900); await shot('sleep');
  await page.click('#b-list'); await page.waitForTimeout(100); await shot('list'); await page.locator('#rows input').nth(4).fill('70'); check((await mix()).clock === 0.7, '목록 조절'); await page.click('#b-shut');
  // 타이머가 끝나면 모두 꺼진다
  await page.click('#b-timer'); check(await page.evaluate(() => window.__lab.tEnd - Date.now() > 14 * 60000), '타이머'); await page.evaluate(() => { window.__lab.tEnd = Date.now() + 300; }); await page.waitForTimeout(900); m = await mix(); check(window_all(m), '타이머 끝 ' + JSON.stringify(m)); check(await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['lofi-mixer'].best.on >= 6), '기록');
  await page.evaluate(() => localStorage.setItem('wl_lofi-mixer', '{"mix":{"rain":"x","music":9},"disc":77}')); await page.reload(); await page.waitForTimeout(400); m = await mix(); check(m.rain === 0.45 && m.music === 1, '깨진 저장');
}
const window_all = (m) => ['rain', 'music', 'cat', 'kettle', 'clock', 'fan', 'bell'].every((k) => m[k] === 0);
