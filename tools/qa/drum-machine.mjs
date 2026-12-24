export async function play({ page, check, mobile, shot }) {
  if (!mobile) {
    const r = await page.evaluate(async () => {
      const L = window.__lab, out = { v: {}, b: [] }, stat = (d, a = 0, b = d.length) => { let p = 0, e = 0; for (let i = a; i < b; i++) { p = Math.max(p, Math.abs(d[i])); e += d[i] * d[i]; } return [+p.toFixed(3), +Math.sqrt(e / (b - a)).toFixed(3)]; };
      for (const t of L.TR) { const o = new OfflineAudioContext(1, 44100, 44100); L.hit(o, o.destination, t.id, 0.01, 1, t.d, 2); const d = (await o.startRendering()).getChannelData(0); let k = 0; while (Math.abs(d[k]) < 0.01 && k < d.length) k++; out.v[t.id] = [...stat(d, 0, 13230), +(k / 44.1).toFixed(1)]; }
      for (let i = 0; i < L.BEATS.length; i++) { L.loadBeat(i); const b = await L.bounce(1); out.b.push(stat(b.getChannelData(0))); }
      // 박자: 짧은 하이햇만 스윙 0.5로 그려, 소리 시작 위치를 잰다
      L.loadBeat(1); L.st.pat[0].t.forEach((r, k) => r.fill(k === 3 ? 1 : 0)); L.st.chain = [0]; L.st.swing = 0.5; L.st.p[3][1] = 0; const d = (await L.bounce(1)).getChannelData(0), err = [];
      for (let i = 0; i < 16; i++) { const t = L.stepTime(i, 124, 0.5) + 0.002, s = Math.round(t * 44100); let pk = 0, at = 0; for (let k = s - 400; k < s + 1500; k++) if (Math.abs(d[k] || 0) > pk) pk = Math.abs(d[k]); for (let k = s - 400; k < s + 1500; k++) if (Math.abs(d[k] || 0) > pk * 0.25) { at = k; break; } err.push((at - s) / 44.1); }
      out.onset = [Math.min(...err), Math.max(...err)].map((v) => +v.toFixed(2)); L.loadBeat(0); return out;
    });
    console.log('  drum', JSON.stringify(r));
    check(Object.values(r.v).every(([p, q]) => p > 0.15 && p < 1.3), '악기 크기 ' + JSON.stringify(r.v)); check(r.b.every(([p, q]) => p < 0.99 && q > 0.06), '비트 크기 ' + JSON.stringify(r.b)); check(r.onset[1] - r.onset[0] < 1.5, '박자 오차 ' + r.onset);
  }
  const code0 = await page.evaluate(() => window.__lab.encode()), lab = (f, a) => page.evaluate(f, a), awake = () => lab(() => window.__lab.awake.filter(Boolean).length), mid = async (i) => { const b = await page.locator('.track').nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  // 처음 한 번 누르면 바로 박자가 서고, 하나씩 깨우면 쌓이다가 여덟에서 한꺼번에 터진다
  check(await awake() === 0, '처음부터 깨어 있음'); await page.mouse.click(...await mid(1)); await page.waitForTimeout(500); check(await lab(() => window.__lab.playing && window.__lab.logT.length > 2) && await awake() === 3, '첫 터치에 비트가 안 섬');
  for (const i of [7, 2, 4, 6, 5]) await page.mouse.click(...await mid(i)); check(await awake() === 8, '깨우기 실패'); await page.waitForFunction(() => window.__lab.full === 1, null, { timeout: 8000 }).catch(() => {}); check(await lab(() => window.__lab.full === 1), '여덟이 모여도 터지지 않음'); await shot('drop');
  // 누르고 있으면 박자에 맞춰 구른다
  await lab(() => { const f = OscillatorNode.prototype.start; window.__n = 0; OscillatorNode.prototype.start = function (...a) { window.__n++; return f.apply(this, a); }; window.__lab.st.pat.forEach((p) => p.t.forEach((r) => r.fill(0))); }); await page.waitForTimeout(400); await lab(() => { window.__n = 0; }); await page.mouse.move(...await mid(6)); await page.mouse.down(); await page.waitForTimeout(1100); await page.mouse.up(); check(await lab(() => window.__n) >= 8, '누르고 있어도 구르지 않음');
  await page.click('#b-rest'); check(await awake() === 7, '재우기 실패'); await page.click('#b-rest'); await page.click('#b-play'); await lab((c) => { window.__lab.decode(c); window.__lab.logT.length = 0; }, code0);
  await page.click('#b-play'); await page.waitForTimeout(3000); await shot('play');
  const t = await page.evaluate(() => { const L = window.__lab, l = L.logT; return { n: l.length, e: Math.max(...l.slice(1).map((x, i) => Math.abs((x.t - l[i].t) - (60 / L.st.bpm / 4) * (1 + (x.pos % 2 ? 1 : -1) * L.st.swing * 0.4)))), lv: L.level() }; });
  check(t.n > 12 && t.e < 1e-6, '예약 간격 ' + JSON.stringify(t));
  await page.click('.track >> nth=0'); await page.evaluate(() => { window.__lab.st.chain = [0]; });
  const v0 = await page.evaluate(() => window.__lab.st.pat[window.__lab.st.cur].t[0][4]); await page.click('.key >> nth=4'); check(await page.evaluate(() => window.__lab.st.pat[window.__lab.st.cur].t[0][4]) === (v0 + 1) % 3, '칸이 안 바뀜');
  await page.click('#b-undo'); check(await page.evaluate(() => window.__lab.st.pat[window.__lab.st.cur].t[0][4]) === v0, '되돌리기 실패');
  await page.click('.track >> nth=7'); const kb = await page.locator('.key >> nth=2').boundingBox(); await page.mouse.move(kb.x + 10, kb.y + 20); await page.mouse.down(); await page.mouse.move(kb.x + 10, kb.y - 30, { steps: 5 }); await page.mouse.up(); check(await page.evaluate(() => window.__lab.st.pat[window.__lab.st.cur].n[2]) >= 2, '베이스 음 끌기 실패');
  await page.click('#b-rec'); await page.click('.track >> nth=6'); check(await page.evaluate(() => window.__lab.st.pat[window.__lab.st.cur].t[6].some(Boolean)), '두드려 넣기 실패'); await page.click('#b-rec');
  await page.click('#b-chain'); await page.click('#pats .mini >> nth=0'); await page.click('#pats .mini >> nth=1'); await page.click('#b-chain'); check((await page.evaluate(() => window.__lab.st.chain.join(''))) === '01', '잇기 실패'); await shot('bass');
  await page.click('#b-play'); check(!(await page.evaluate(() => window.__lab.playing)), '멈추지 않음');
  await page.evaluate((c) => { localStorage.removeItem('wl_drum_song'); location.hash = 'b=' + c; }, code0); await page.reload(); await page.waitForTimeout(400); check(await page.evaluate(() => window.__lab.encode()) === code0, '링크 복원 실패');
  await page.click('#b-beats'); await page.waitForTimeout(200); await shot('beats'); await page.click('.cass >> nth=4'); await page.waitForTimeout(500); check(await page.evaluate(() => window.__lab.st.bpm === 118 && window.__lab.playing), '비트 고르기 실패');
}
