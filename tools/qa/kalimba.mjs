export async function play({ page, check, mobile, shot }) {
  if (mobile) await page.evaluate(async () => { (await import('../lib/kit.js')).audio.ensure(); }); // 단추를 먼저 눌러 소리 장치가 이미 켜진 경우
  const r = await page.evaluate(async () => {
    const L = window.__lab, sr = 44100, bad = [], pw = (d, f) => { let a = 0, b = 0; const n = 32768; for (let i = 2000; i < n; i++) { const w = 6.283185307 * f * i / sr, h = 0.5 - 0.5 * Math.cos(6.2832 * (i - 2000) / (n - 2000)); a += d[i] * h * Math.cos(w); b += d[i] * h * Math.sin(w); } return Math.hypot(a, b); };
    for (let v = 0; v < 3; v++) for (const n of [0, 5, 11, 16]) { const d = L.render(v, n, sr), f = 440 * 2 ** ((L.MIDI[n] + L.VOICES[v].oct - 69) / 12), c = pw(d, f); if (!(c > 3 * pw(d, f * 1.0595) && c > 3 * pw(d, f / 1.0595))) bad.push([v, n]); }
    const songs = []; for (const s of L.SONGS) { const m = s.ev.filter((e) => !e.k); songs.push([s.name, s.len, m.length, Math.min(...s.ev.map((e) => e.n)), Math.max(...s.ev.map((e) => e.n))]); } const lv = []; for (const s of [0, 3, 5]) for (const v of [0, 1]) lv.push(await L.bounce(L.SONGS[s], v)); return { bad, songs, lv };
  });
  if (!mobile) console.log('  kalimba', JSON.stringify(r));
  check(!r.bad.length, '음높이 ' + JSON.stringify(r.bad)); check(r.songs.every((s) => s[3] >= 0 && s[4] <= 16), '음역 벗어남'); check(r.lv.every((x) => x.peak < 0.98 && x.rms > 0.03), '크기 ' + JSON.stringify(r.lv));
  const tap = async (n) => { const p = await page.evaluate((n) => { const L = window.__lab.L; return [L.x(n), L.tip(n) - 30]; }, n); if (mobile) await page.touchscreen.tap(...p); else await page.mouse.click(...p); };
  // 따라 치기: 작은 별을 끝까지
  await page.waitForTimeout(400); await tap((await page.evaluate(() => window.__lab.need))[0]); await page.waitForTimeout(350); await tap(0); await page.waitForTimeout(80); check(await page.evaluate(() => window.__lab.miss) === 1, '틀린 음을 세지 않음'); await shot('follow');
  for (let i = 0; i < 60 && !(await page.evaluate(() => window.__lab.done)); i++) await tap((await page.evaluate(() => window.__lab.need))[0]);
  check(await page.evaluate(() => window.__lab.done), '끝까지 못 감'); check(await page.evaluate(() => JSON.parse(localStorage.getItem('wl_kalimba'))['작은 별'] === 1), '기록 없음');
  // 오르골: 예약 간격
  await page.waitForTimeout(1500); await page.click('[data-m=box]'); await page.evaluate(() => { window.__lab.played.length = 0; }); await page.click('#acts .k-btn >> nth=0'); await page.waitForTimeout(3500); await shot('box');
  const e = await page.evaluate(() => { const p = window.__lab.played, ev = window.__lab.cur.ev, b = 96 / 60; return { n: p.length, err: Math.max(...p.map((q, i) => Math.abs((q.t - p[0].t) - (ev[i].t - ev[0].t) / b))) }; }); check(e.n > 5 && e.err < 1e-6, '오르골 박자 ' + JSON.stringify(e));
  // 손잡이를 직접 돌리기
  const c = await page.evaluate(() => { const c = window.__lab.L.crank; return [c.x, c.y, c.r]; }); await page.mouse.move(c[0], c[1] - c[2]); await page.mouse.down(); const h0 = await page.evaluate(() => window.__lab.head); for (let i = 1; i <= 12; i++) await page.mouse.move(c[0] + Math.sin(i * 0.5) * c[2], c[1] - Math.cos(i * 0.5) * c[2]); await page.mouse.up(); check(await page.evaluate(() => window.__lab.head) > h0 + 2, '손잡이가 안 돌아감');
  // 훑기, 새기기, 링크
  await page.click('[data-m=free]'); await page.click('#acts .k-btn >> nth=0'); const g = await page.evaluate(() => { const L = window.__lab.L; return [L.x(15), L.x(16), L.tip(15) - 20]; }); await page.mouse.move(g[0], g[2]); await page.mouse.down(); await page.mouse.move(g[1], g[2], { steps: 40 }); await shot('rec'); await page.mouse.up(); await page.click('#acts .k-btn >> nth=0');
  const t = await page.evaluate(() => window.__lab.tape?.ev.length); check(t >= 16, '훑기 녹음 ' + t);
  await page.evaluate(() => { location.hash = 't=' + window.__lab.pack(window.__lab.tape); }); await page.reload(); await page.waitForTimeout(300); check(await page.evaluate(() => window.__lab.mode === 'box' && window.__lab.cur.ev.length) === t, '링크 복원 실패');
  await page.click('#b-song'); await page.waitForTimeout(150); await shot('sheet'); await page.click('#b-shut');
}
