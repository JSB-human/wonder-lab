export async function play({ page, check, mobile, shot }) {
  const lab = (f, a) => page.evaluate(f, a); await lab(() => window.__lab.stopDemo());
  const r = await page.evaluate(async () => {
    const L = window.__lab, N = 512, y = Array.from({ length: N }, (_, i) => 0.7 * Math.sin(6.283185307 * i / N + 0.4) + 0.3 * Math.sin(6.283185307 * 5 * i / N - 1.1)), a = L.analyse(y), out = { an: [a.amp[0], a.amp[4], a.ph[0], a.ph[4], a.amp[2]], lv: [] };
    for (let p = 0; p < L.PRE.length; p++) { L.preset(p); const o = new OfflineAudioContext(1, 22050, 44100), s = o.createOscillator(), g = o.createGain(); s.setPeriodicWave(L.waveOf(o)); s.frequency.value = 220; g.gain.value = L.norm().g; s.connect(g).connect(o.destination); s.start(); const d = (await o.startRendering()).getChannelData(0); let pk = 0, e = 0; for (const v of d) { pk = Math.max(pk, Math.abs(v)); e += v * v; } let err = 0; for (let i = 0; i < 400; i++) err = Math.max(err, Math.abs(d[i] - L.norm().g * L.at(L.st.amp, L.st.ph, 6.283185307 * 220 * i / 44100, L.st.n))); out.lv.push([L.PRE[p][0], +pk.toFixed(2), +Math.sqrt(e / d.length).toFixed(3), +err.toFixed(3)]); }
    L.preset(1); return out;
  });
  if (!mobile) console.log('  wave', JSON.stringify(r));
  check(Math.abs(r.an[0] - 0.7) < 1e-4 && Math.abs(r.an[1] - 0.3) < 1e-4 && Math.abs(r.an[2] - 0.4) < 1e-3 && Math.abs(r.an[3] + 1.1) < 1e-3 && r.an[4] < 1e-4, '분해 계산 ' + r.an);
  check(r.lv.every(([, p, q, e]) => p < 0.6 && q > 0.05 && e < 0.06), '소리 ' + JSON.stringify(r.lv)); // 화면 식과 실제 소리의 표본이 같은지
  await page.waitForTimeout(500); await shot('square');
  // 원을 톡 누르고, 문질러 돌리고, 종이를 톡 누른다. 모두 소리가 나야 한다
  const b = await page.locator('#scope').boundingBox(), G = await lab(() => window.__lab.geo), at = (x, y) => [b.x + x, b.y + y], X = (u) => b.x + G.sx + G.sw * u, Y = (v) => b.y + G.mid - v * G.amp;
  await lab(() => { const f = OscillatorNode.prototype.start; window.__n = 0; OscillatorNode.prototype.start = function (...a) { window.__n++; return f.apply(this, a); }; });
  await page.mouse.click(...at(G.cx + 12, G.cy)); check(await lab(() => window.__n) >= 1, '원을 눌러도 소리 없음');
  const t0 = await lab(() => window.__lab.th), n0 = await lab(() => window.__n); await page.mouse.move(...at(G.cx + G.ry * 0.7, G.cy)); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(...at(G.cx + Math.cos(i * 0.26) * G.ry * 0.7, G.cy - Math.sin(i * 0.26) * G.ry * 0.7)); await page.mouse.up();
  check(await lab(() => window.__lab.th) - t0 > 4, '문질러도 원이 안 돎'); check(await lab(() => window.__n) - n0 >= 4, '돌려도 똑딱이지 않음');
  const n1 = await lab(() => window.__n); await page.mouse.click(X(0.6), Y(0.1)); check(await lab(() => window.__n) > n1, '종이를 눌러도 소리 없음');
  // 손으로 긋기: 단추 없이 종이띠에 바로 긋는다
  const f = (u) => (u < 0.3 ? u / 0.3 : u < 0.5 ? 0.35 : u < 0.8 ? -0.7 : -0.7 + (u - 0.8) * 3.4); await page.mouse.move(X(0.06), Y(0)); await page.mouse.down(); for (let i = 1; i <= 40; i++) await page.mouse.move(X(0.06 + i / 40 * 0.86), Y(f(i / 40))); await shot('drawing'); await page.mouse.up();
  await page.waitForTimeout(700); await shot('building'); await page.waitForFunction(() => !window.__lab.building, null, { timeout: 7000 }).catch(() => {}); await page.waitForTimeout(250);
  check(await lab(() => !window.__lab.building && window.__lab.st.n === 32 && window.__lab.errOf() < 0.15), '그린 파형 재현 실패'); check(await lab(() => window.__lab.on), '소리 자동 시작 실패'); await shot('drawn');
  // 재생 중인 소리의 배음 비율이 막대와 맞는지
  await page.click('#pre .k-btn >> nth=2'); await page.waitForTimeout(1100); const s = await lab(() => window.__lab.spec()); const d = s.map((v, i) => v - s[0] + 20 * Math.log10(i + 1)); check(Math.max(...d.map(Math.abs)) < 2, '톱니파 배음 ' + d.map((v) => v.toFixed(1)));
  // 맞추기: 폰에서는 접어 둔 막대가 저절로 나온다
  await page.click('#b-game'); await page.waitForTimeout(400); check(await page.isVisible('#bars'), '맞추기에서 막대가 안 보임'); await shot('game'); const bb = await page.locator('#bars').boundingBox(), t = await lab(() => window.__lab.game.amp[2]); await page.mouse.click(bb.x + bb.width * 2.5 / 32, bb.y + bb.height - 20 - t * (bb.height - 32)); await page.waitForTimeout(200); check(await lab(() => window.__lab.game.won), '맞추기 판정 실패'); check(await lab(() => localStorage.getItem('wl_wave_stage') === '1'), '단계 저장 실패');
  await page.click('#b-game'); await page.click('#b-sound'); const e = await lab(() => { const a = window.__lab.encode(); return window.__lab.decode(a) && window.__lab.encode() === a; }); check(e, '링크 왕복 실패');
}
