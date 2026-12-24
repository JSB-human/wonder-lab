export async function play({ page, check, mobile, shot }) {
  const st = () => page.evaluate(() => { const L = __lab, c = L.G.cur; return { mode: L.mode, score: L.G.score, lines: L.G.lines, hold: L.G.hold, x: c?.x, y: c?.y, r: c?.r, k: c?.k, rows: L.G.rows.length, heap: L.heap, coach: L.coach, wall: L.C.w, filled: L.G.grid.reduce((a, q) => a + q.filter(Boolean).length, 0) }; });
  check((await st()).mode === 'demo', '첫 화면은 시범'); check((await st()).rows > 10, '시범 조각보가 이미 걸려 있다');
  { const q = await page.evaluate(() => ({ ...__lab.B })); if (mobile) await page.touchscreen.tap(q.x + q.w / 2, q.y + 60); else await page.mouse.click(q.x + q.w / 2, q.y + 60); }
  let a = await st(); check(a.mode === 'play' && a.score === 0, '판을 누르면 바로 시작'); check(a.coach === 0, '처음에는 옮기는 법부터 알려 준다');
  if (mobile) check(await page.evaluate(() => { const L = __lab; return L.B.w / innerWidth > .6 && L.C.w === innerWidth; }), '판이 크고 이은 줄은 벽을 채운다');
  // 회전·벽차기 규칙
  const kick = await page.evaluate(async () => { const { makeGame } = await import('./game.js'); const g = makeGame(); g.spawn(1); g.cur.r = 1; g.cur.x = -2; g.cur.y = 5; const i = g.rotate(1); const h = makeGame(); h.spawn(3); const seen = new Set(h.queue.slice(0, 7)).size; const z = [g.cur.x, i]; let n = 0; while (h.move(-1)) n++; return { z, seen, n }; });
  check(kick.z[1] && kick.z[0] === 0, `벽에 붙은 긴 조각이 밀려나며 돈다 ${JSON.stringify(kick)}`); check(kick.seen === 7, '일곱 조각이 고르게 나온다');
  if (mobile) {
    const B = await page.evaluate(() => ({ ...__lab.B })), cx = B.x + B.w / 2, cy = B.y + B.h / 2; const cdp = await page.context().newCDPSession(page);
    const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    a = await st(); await T('touchStart', cx, cy); for (let i = 1; i <= 8; i++) await T('touchMove', cx + i * 8, cy); await T('touchEnd'); let b = await st(); check(b.x > a.x, `끌면 옮겨진다 ${a.x}→${b.x}`);
    await page.evaluate(() => { while (__lab.G.cur.k === 2) __lab.G.swap() || __lab.G.drop(); }); await page.waitForTimeout(60);
    a = await st(); await page.touchscreen.tap(cx, cy); b = await st(); check(b.r !== a.r || a.k === 2, '두드리면 돈다');
    await T('touchStart', cx, cy); await Promise.all([T("touchMove", cx, cy + 60), T("touchMove", cx, cy + 130), T("touchEnd")]); await page.waitForTimeout(80); b = await st(); check(b.filled >= a.filled + 4, `아래로 튕기면 놓인다 ${a.filled}→${b.filled}`);
    await page.locator('[data-k=hold]').tap(); check((await st()).hold > 0, '맡기기');
  } else {
    await page.keyboard.press('KeyC'); check((await st()).hold > 0, '맡기기'); a = await st(); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(420); await page.keyboard.up('ArrowLeft'); let b = await st(); check(b.x <= a.x - 3, `누르고 있으면 끝까지 간다 ${a.x}→${b.x}`);
    a = await st(); await page.keyboard.press('Space'); await page.waitForTimeout(60); b = await st(); check(b.filled === a.filled + 4 && b.score > a.score, '스페이스로 놓기');
    await page.keyboard.press('KeyP'); check((await st()).mode === 'pause', '멈춤'); await page.keyboard.press('KeyP'); check((await st()).mode === 'play', '이어 하기');
  }
  check((await st()).coach > 0, '해 보면 다음 안내로 넘어간다');
  // 실제 입력으로 조각을 맞춘다
  const solve = async (ms, until) => { const t = Date.now(); while (Date.now() - t < ms) { const m = await page.evaluate(() => { const L = __lab, c = L.G.cur, m = L.best(); return { mode: L.mode, lines: L.G.lines, r: c?.r, x: c?.x, m }; }); if (until(m)) return m; if (m.mode !== 'play' || !m.m) { await page.waitForTimeout(20); continue; } for (let i = 0; i < (m.m.r - m.r + 4) % 4; i++) await page.evaluate(() => __lab.act('cw')); await page.evaluate((tx) => { for (let i = 0; i < 10; i++) { const d = Math.sign(tx - (__lab.G.cur?.x ?? tx)); if (!d) break; __lab.act(d < 0 ? 'left' : 'right'); } }, m.m.x); await page.keyboard.press('Space'); await page.waitForTimeout(16); } return st(); };
  await solve(9000, (m) => m.lines >= 12); a = await st(); check(a.lines >= 8, `줄이 꿰매진다 ${a.lines}`); check(a.rows === a.lines, '이은 줄이 조각보에 붙는다'); await shot('play');
  await page.evaluate(() => { __lab.start('sprint'); }); await solve(1500, (m) => m.lines >= 3); await page.evaluate(() => { __lab.rows = 39; }); await solve(8000, (m) => m.mode === 'end'); await page.waitForTimeout(1100);
  a = await st(); check(a.mode === 'end' && a.lines >= 40, `마흔 줄이면 끝 (${a.mode}, ${a.lines})`); await shot('done'); check(await page.evaluate(() => JSON.parse(localStorage['wonderlab:v1'])['tetris-neon'].sprint > 0), '빠른 기록');
  await page.locator('#c-acts button').first().click(); await solve(2500, (m) => m.lines >= 4); for (let i = 0; i < 26 && (await st()).mode === 'play'; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(40); }
  await page.waitForTimeout(1500); a = await st(); check(a.mode === 'end', `넘치면 끝 (${a.mode})`); check(a.heap >= 40, `넘친 조각이 쏟아진다 ${a.heap}`); await shot('over'); check(await page.evaluate(() => JSON.parse(localStorage['wonderlab:v1'])['tetris-neon'].best?.score > 0), '점수 기록');
  await page.locator('#c-acts button').first().click(); check((await st()).score === 0, '다시 시작');
}
