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
  // 그림을 누르면 바로 울리고, 문지르면 계단이 돌고, 듣다 보면 물음이 떠오른다
  const lab = (f) => page.evaluate(f), art = () => page.locator('#art').boundingBox(), go = async (id) => { await page.evaluate((h) => { location.hash = h; }, id); await page.waitForTimeout(200); };
  const spot = async (u, v) => { const b = await art(), h = await lab(() => window.__lab.H); return [b.x + b.width * u, b.y + h * v]; }, answer = async (n) => { if (await lab(() => window.__lab.mode) !== 'ask') await page.click('.answer'); await page.waitForTimeout(80); await page.locator('#ask .k-btn').nth(n).click(); };
  if (mobile) check(await lab(() => window.__lab.H * document.querySelector('#art').clientWidth / innerWidth / innerHeight) > 0.5, '폰에서 그림이 화면 절반보다 작음');
  const p0 = await spot(0.5, 0.8); await page.mouse.click(...p0); await page.waitForTimeout(700);
  check(await lab(() => window.__lab.playing && window.__lab.level() > 0.02), '그림을 눌러도 소리가 없음');
  const s0 = await lab(() => window.__lab.stair), a = await spot(0.8, 0.5), b = await spot(0.5, 0.85); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] * 2 + b[0]) / 3, (a[1] * 2 + b[1]) / 3 + 20, { steps: 4 }); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up();
  check(Math.abs(await lab(() => window.__lab.stair) - s0) > 1.5, '문질러도 계단이 안 돎'); await shot('shepard');
  await lab(() => { window.__lab.S.listen = 9.3; }); await page.waitForFunction(() => window.__lab.mode === 'ask', null, { timeout: 2500 }).catch(() => {}); check(await lab(() => window.__lab.mode) === 'ask', '들어도 물음이 안 떠오름');
  await page.locator('#ask .k-btn').nth(2).click(); await page.waitForTimeout(900); check(await page.isVisible('#truth'), '해설이 안 나옴'); await shot('xray');
  await page.locator('#ctl .k-btn--go').click(); await page.waitForTimeout(500); check(await lab(() => window.__lab.cur) === 'risset', '다음 방으로 안 감');
  for (const [id, n] of [['risset', 700], ['missing', 700], ['binaural', 400], ['continuity', 500], ['octave', 400], ['noise', 400]]) {
    await go(id); await page.click('#ctl .k-btn >> nth=0'); await page.waitForTimeout(n); check(await lab(() => window.__lab.playing), id + ' 재생 안 됨');
    if (['missing', 'continuity', 'noise'].includes(id)) { await answer(0); await page.waitForTimeout(id === 'continuity' ? 1300 : 600); check(await page.isVisible('#truth'), id + ' 풀이 없음'); await shot(id); if (id === 'continuity') check(await lab(() => window.__lab.S.noise === 0 && window.__lab.playing), '기둥이 걷히지 않음'); }
  }
  // 세온음: 절반은 단추, 절반은 그림을 밀어서 답한다
  await go('tritone'); await page.click('#ctl .k-btn');
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(110); if (i < 8) await page.locator('#extra .k-btn').nth(i % 3 ? 0 : 1).click(); else { const up = i % 2, m = await spot(0.5, 0.5); await page.mouse.move(...m); await page.mouse.down(); await page.mouse.move(m[0], m[1] + (up ? -80 : 80), { steps: 4 }); await page.mouse.up(); check(await lab(() => Object.values(window.__lab.S.tri.res).length) === i + 1, '밀어서 답하기 안 됨'); } }
  check(await page.isVisible('#truth'), '세온음 결과 없음'); await page.waitForTimeout(1500); await shot('tritone');
  await go('metronome'); await page.click('#ctl .k-btn'); await page.waitForSelector('#tap:not(:disabled)');
  for (let i = 0; i < 8; i++) { if (i < 4) await page.locator('#tap').dispatchEvent('pointerdown'); else await page.mouse.click(...await spot(0.5, 0.5)); await page.waitForTimeout(120); }
  check(await page.isVisible('#truth'), '메트로놈 결과 없음'); await shot('metronome');
  await go('ceiling'); const q = await spot(0.5, 0.7), w = await spot(0.5, 0.3); await page.mouse.move(...q); await page.mouse.down(); await page.waitForTimeout(60); const f0 = await lab(() => window.__lab.S.hz); await page.mouse.move(...w, { steps: 6 }); const f1 = await lab(() => window.__lab.S.hz); await page.mouse.up(); check(f1 > f0 + 4000, `풍선을 끌어도 음이 안 오름 ${f0}→${f1}`);
  await page.click('#ctl .k-btn--go'); await page.waitForTimeout(700); await page.click('#ctl .k-btn >> nth=1'); check(await lab(() => window.__lab.S.ear > 8000), '천장 측정 안 됨'); await shot('ceiling');
  check(await lab(() => Object.keys(JSON.parse(localStorage.getItem('wl_museum'))).length) >= 7, '관람 기록 저장 안 됨');
}
