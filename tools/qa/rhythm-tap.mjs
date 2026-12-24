export async function play({ page, check, shot, mobile }) {
  const info = await page.evaluate(() => __lab.SONGS.map((s) => { const x = __lab.expand(s); return { t: s.title, len: +x.length.toFixed(1), n: [0, 1, 2].map((d) => __lab.chart(x, d).length), lanes: [0, 1, 2, 3].map((l) => __lab.chart(x, 1).filter((n) => n.lane === l).length), clash: [0, 1, 2].map((d) => { const c = __lab.chart(x, d); return c.filter((a, i) => c.some((b, j) => j > i && b.lane === a.lane && b.t < a.t + a.hold + 0.08)).length; }) }; }));
  if (!mobile) console.log('  rhythm', JSON.stringify(info));
  for (const s of info) { check(s.clash.every((c) => c === 0), `${s.t}: 같은 줄에서 겹치는 음 ${s.clash}`); check(s.lanes.every((n) => n > 8), `${s.t}: 줄 치우침 ${s.lanes}`); }
  // 시작 화면의 포스터를 두드리면 가락이 한 음씩 나온다
  const v = page.viewportSize(); for (let i = 0; i < 3; i++) { if (mobile) await page.touchscreen.tap(v.width * (0.3 + i * 0.2), 60); else await page.mouse.click(v.width * (0.6 + i * 0.1), 90); await page.waitForTimeout(90); } check(await page.evaluate(() => __lab.jam) === 3, '포스터를 두드려도 가락이 안 나옴'); await shot('jam');
  // 자동 연주로 소리 크기와 진행을 본다
  await page.click('#b-start'); await page.evaluate(() => { __lab.G.auto = true; const a = __lab.audio, n = a.ctx.createAnalyser(); n.fftSize = 2048; a.master.connect(n); window.__pk = 0; const b = new Float32Array(2048); setInterval(() => { n.getFloatTimeDomainData(b); for (const v of b) window.__pk = Math.max(window.__pk, Math.abs(v)); }, 30); });
  await page.waitForTimeout(8200); await shot('play1');
  const m = await page.evaluate(() => ({ pk: window.__pk, c: __lab.G.c, combo: __lab.G.combo })); if (!mobile) console.log('  rhythm', JSON.stringify(m)); check(m.pk > 0.1 && m.pk < 1.6, `소리 크기 ${m.pk}`); check(m.c.m === 0 && m.combo >= 5, '자동 연주가 끊김');
  await page.click('#b-pause'); const t1 = await page.evaluate(() => __lab.songT()); await page.waitForTimeout(400); check(Math.abs(await page.evaluate(() => __lab.songT()) - t1) < 0.05, '멈춤 중에 곡이 흐름');
  // 멈춘 채 빈 곳을 건드리거나 다른 화면에 다녀와도 소리 장치가 깨어나지 않는다
  const clock = () => page.evaluate(async () => (await import(new URL('../lib/kit.js', location.href).href)).audio.ctx.currentTime);
  await page.waitForTimeout(150); let c1 = await clock(); await page.mouse.click(20, 200); await page.waitForTimeout(400); check(await clock() - c1 < 0.05, '멈춘 채 빈 곳을 누르니 곡이 흐름');
  await page.evaluate(() => { let h = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); h = false; document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  c1 = await clock(); await page.waitForTimeout(400); check(await clock() - c1 < 0.05, '멈춘 채 다녀오니 곡이 흐름');
  await page.click('#b-quit');
  // 진짜 키 입력: 음이 판정선에 닿을 때 누른다
  await page.evaluate(() => { __lab.setDiff(1); __lab.pick(2); const x = __lab.expand(__lab.SONGS[2]); __lab.begin(2, x.length - 9); const K = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], done = new Set(); (function f() { const G = __lab.G; if (!G || __lab.state !== 'play') return; const t = __lab.songT(); for (const n of G.notes) if (!done.has(n) && t >= n.t - 0.004) { done.add(n); dispatchEvent(new KeyboardEvent('keydown', { code: K[n.lane] })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code: K[n.lane] })), n.hold ? n.hold * 1000 + 60 : 40); } requestAnimationFrame(f); })(); });
  await page.waitForTimeout(3600); await shot('play3');
  await page.waitForFunction(() => __lab.state === 'result', null, { timeout: 12000 }); await page.waitForTimeout(300); await shot('result');
  const r = await page.evaluate(() => ({ c: __lab.G.c, s: __lab.G.score, rec: JSON.parse(localStorage['wonderlab:v1'])['rhythm-tap'].best })); if (!mobile) console.log('  rhythm', JSON.stringify(r));
  check(r.c.m === 0 && r.s > 9e5, `키 입력 판정 ${JSON.stringify(r.c)}`); check(r.rec.score === r.s && r.rec.rank, '기록이 남지 않음'); check(await page.evaluate(() => __lab.prints === __lab.G.notes.length), '맞힌 음이 포스터에 다 찍히지 않음');
  // 서른 번 이어 치면 화면이 뒤집히고, 놓치면 돌아온다
  await page.evaluate(() => { __lab.pick(1); const x = __lab.expand(__lab.SONGS[1]); __lab.begin(1, x.length - 16); __lab.G.auto = true; }); await page.waitForFunction(() => __lab.hot, null, { timeout: 16000 }); check(await page.evaluate(() => __lab.G.combo) >= 30, '서른 번 전에 뒤집힘'); await page.waitForTimeout(500); await shot('hot'); await page.evaluate(() => { __lab.G.auto = false; }); await page.waitForFunction(() => !__lab.hot, null, { timeout: 6000 });
  await page.waitForFunction(() => __lab.state === 'result', null, { timeout: 12000 }); await page.click('#b-menu'); await page.evaluate(() => __lab.pick(1)); await page.waitForTimeout(200); await shot('menu2');
}
