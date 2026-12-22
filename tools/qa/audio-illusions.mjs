export async function play({ page, check, mobile, shot }) {
  const r = await page.evaluate(() => {
    const G = window.__lab.gen, C = window.__lab.CONT, sr = 44100, out = {};
    const pw = (d, f, a = 0, n = 16384) => { let x = 0, y = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * f * i / sr, h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); x += d[a + i] * h * Math.cos(w); y += d[a + i] * h * Math.sin(w); } return 2 * Math.hypot(x, y) / n * 2; };
    const pk = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0), rms = (d, a = 0, b = d.length) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
    const all = { shep: G.genShepard(sr), ris: G.genRisset(sr), miss: G.genMissing(sr), tune: G.genMissTune(sr), bi: G.genBinaural(sr, 10), bim: G.genBinaural(sr, 10, true), tri: G.genTritone(sr, 3), con: G.genContinuity(sr, 1), oct: G.genOctave(sr), n0: G.genNoise(sr, 0), n1: G.genNoise(sr, 1), n2: G.genNoise(sr, 2) };
    out.peak = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, [+pk(v[0]).toFixed(3), +rms(v[0]).toFixed(3)]]));
    // 이음매: 끝→처음의 도약이 안쪽 최대 도약보다 크지 않아야 한다
    const seam = (d) => { let m = 0; for (let i = 1; i < d.length; i++) m = Math.max(m, Math.abs(d[i] - d[i - 1])); return Math.abs(d[0] - d[d.length - 1]) / m; };
    out.seam = { shep: seam(all.shep[0]), ris: seam(all.ris[0]), bi: seam(all.bi[1]) };
    const s = all.shep[0]; out.shepBand = [pw(s, 440 * 2 ** 0.0, 0) / 1, 0];
    const b = Math.round(sr * 1.25); out.miss = { a220: pw(all.miss[0], 220, 2000), b220: pw(all.miss[0], 220, b), b440: pw(all.miss[0], 440, b), b660: pw(all.miss[0], 660, b) };
    out.oct = { l1: pw(all.oct[0], 400, 500, 8192), l1h: pw(all.oct[0], 800, 500, 8192), r1: pw(all.oct[1], 800, 500, 8192), r1l: pw(all.oct[1], 400, 500, 8192) };
    const gap = Math.round((C.on + 0.05) * sr), N = 4096; out.con = { tone: rms(all.con[0], 4000, 20000), noise: rms(all.con[0], gap, gap + 6000), bare: rms(G.genContinuity(sr, 0)[0], gap, gap + 6000), band: pw(all.con[0], C.f, gap, N) };
    const oct = (d, f) => { let e = 0; for (let k = 0; k < 24; k++) for (let j = 0; j < 6; j++) e += pw(d, f * 2 ** ((k + 0.5) / 24), j * 30000, 8192) ** 2; return 10 * Math.log10(e); };
    out.slope = [0, 1, 2].map((k) => +((oct(all['n' + k][0], 4000) - oct(all['n' + k][0], 500)) / 3).toFixed(2));
    return out;
  });
  if (!mobile) console.log('  museum', JSON.stringify(r));
  check(Object.values(r.peak).every(([p, q]) => p < 0.9 && q > 0.02), '소리 크기 ' + JSON.stringify(r.peak));
  check(r.seam.shep < 1.05 && r.seam.ris < 0.3 && r.seam.bi < 1.05, '이음매 ' + JSON.stringify(r.seam));
  check(r.miss.b220 < r.miss.a220 * 0.02 && r.miss.b440 < r.miss.b660 * 0.02 && r.miss.b660 > 0.02, '기음 ' + JSON.stringify(r.miss));
  check(r.oct.l1 > 0.05 && r.oct.l1h < 0.01 && r.oct.r1 > 0.05 && r.oct.r1l < 0.01, '옥타브 좌우 ' + JSON.stringify(r.oct));
  check(r.con.bare < 1e-5 && r.con.noise > r.con.tone * 2, '연속성 ' + JSON.stringify(r.con));
  check(Math.abs(r.slope[0]) < 0.6 && Math.abs(r.slope[1] + 3) < 0.6 && Math.abs(r.slope[2] + 6) < 0.8, '잡음 기울기 ' + r.slope); // 진폭²의 밀도 기준
  // 셰퍼드: 듣고 답하고 속 보기
  await page.click('#ctl .k-btn--go'); await page.waitForTimeout(900);
  check(await page.evaluate(() => window.__lab.level()) > 0.02, '재생 소리 없음');
  await shot('shepard'); await page.click('#ask .k-btn >> nth=2'); await page.waitForTimeout(900);
  check(await page.isVisible('#truth'), '해설이 안 나옴'); await shot('xray');
  for (const [id, n] of [['risset', 700], ['missing', 700], ['binaural', 400], ['continuity', 500], ['octave', 300], ['noise', 300]]) { await page.evaluate((h) => { location.hash = h; }, id); await page.waitForTimeout(150); await page.click('#ctl .k-btn >> nth=0'); await page.waitForTimeout(n); check(await page.evaluate(() => window.__lab.playing), id + ' 재생 안 됨'); await shot(id); if (['missing', 'binaural', 'continuity', 'noise'].includes(id)) { await page.click('#ask .k-btn >> nth=0'); await page.waitForTimeout(600); await shot(id + '-x'); } }
  await page.evaluate(() => { location.hash = 'tritone'; }); await page.waitForTimeout(150); await page.click('#ctl .k-btn');
  for (let i = 0; i < 12; i++) await page.click(`#extra .k-btn >> nth=${i % 3 ? 0 : 1}`);
  check(await page.isVisible('#truth'), '세온음 결과 없음'); await page.waitForTimeout(300); await shot('tritone');
  await page.evaluate(() => { location.hash = 'metronome'; }); await page.waitForTimeout(150); await page.click('#ctl .k-btn'); await page.waitForSelector('#tap:not(:disabled)');
  for (let i = 0; i < 8; i++) { await page.locator('#tap').dispatchEvent('pointerdown'); await page.waitForTimeout(120); }
  check(await page.isVisible('#truth'), '메트로놈 결과 없음'); await shot('metronome');
  check(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('wl_museum'))).length) >= 7, '관람 기록 저장 안 됨');
  await page.evaluate(() => { location.hash = 'ceiling'; }); await page.waitForTimeout(200); await page.click('#ctl .k-btn--go'); await page.waitForTimeout(700); await page.click('#ctl .k-btn >> nth=2'); check(await page.evaluate(() => window.__lab.S.ear > 8000), '천장 측정 안 됨'); await shot('ceiling');
}
