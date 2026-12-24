export async function play({ page, check, mobile, shot }) {
  const snap = async (t) => { await page.evaluate(() => { __lab.G.hold = 1; }); await shot(t); await page.evaluate(() => { __lab.G.hold = 0; }); };
  const st = () => page.evaluate(() => __lab.state());
  // 목표까지 가는 길을 찾아 진짜 키로 몬다
  const next = () => page.evaluate(() => { const s = __lab.state(), t = s.gate ? s.depot : s.food, N = s.W, M = s.H, m = (v) => (v + N) % N, w = (v) => (v + M) % M; if (!t || s.mode !== 'run' && s.mode !== 'ready') return null; const body = new Set(s.body.slice(0, -1)), D = [['ArrowRight', 1, 0], ['ArrowLeft', -1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]], seen = new Set([s.head[1] * N + s.head[0]]); let q = [[s.head[0], s.head[1], null]]; while (q.length) { const n = []; for (const [x, y, f] of q) for (const d of D) { if (!f && d[1] === -s.dir[0] && d[2] === -s.dir[1]) continue; const a = m(x + d[1]), b = w(y + d[2]), k = b * N + a; if (seen.has(k) || body.has(k) || __lab.blocked(x + d[1], y + d[2])) continue; seen.add(k); const g = f || d; if (a === t[0] && b === t[1]) return g[0]; n.push([a, b, g]); } q = n; } return null; });
  let need = 7; const drive = async (ms, until) => { const t = Date.now(); let s; while (Date.now() - t < ms) { s = await st(); if (until(s)) return s; if (s.mode === 'over') { await page.locator('#c-acts button').first().click(); await page.evaluate((n) => { __lab.G.need = n; }, need); } const k = await next(); if (k) await page.keyboard.press(k); await page.waitForTimeout(18); } return st(); };
  let s = await st(); check(s.mode === 'ready', '출발 대기'); const h0 = s.head.join(); await page.waitForTimeout(700); check((await st()).head.join() !== h0, '출발 전에도 열차가 혼자 돈다');
  if (mobile) {
    const B = await page.evaluate(() => ({ ...__lab.B, W: innerWidth })); check(B.s / B.W > .94, `판이 폭을 채운다 ${B.s}/${B.W}`); check(!await page.locator('#pad').isVisible(), '화살표 단추는 처음에 숨어 있다');
    const cdp = await page.context().newCDPSession(page), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), swipe = async (dx, dy) => { const x = B.W / 2, y = B.y + B.h + 20; await T('touchStart', x, y); for (let i = 1; i <= 4; i++) await T('touchMove', x + dx * i * 10, y + dy * i * 10); await T('touchEnd'); };
    s = await st(); const go = s.dir[0] ? [0, 1] : [1, 0]; await swipe(...go); check((await st()).mode === 'run', '판 아래를 밀어도 출발'); await page.waitForTimeout(420); s = await st(); check(s.mode !== 'run' || s.dir.join() === go.join(), `민 쪽으로 꺾는다 ${s.dir}`);
    await page.locator('#b-lines').tap(); await page.getByRole('button', { name: '보이기' }).tap(); await page.locator('#b-close').tap(); check(await page.locator('#pad button').nth(2).isVisible(), '원하면 화살표 단추를 보인다');
    await page.evaluate(() => __lab.start(0)); const b = await page.locator('#pad button').nth(2).boundingBox(); await page.touchscreen.tap(b.x + 20, b.y + 20); await page.waitForTimeout(80); check((await st()).mode === 'run', '화살표 버튼으로 출발');
    await page.locator('#b-lines').tap(); await page.getByRole('button', { name: '숨기기' }).tap(); await page.locator('#b-close').tap(); await page.evaluate(() => __lab.start(0));
  }
  s = await drive(12000, (q) => q.got >= 2 && q.mode === 'run'); check(s.got >= 2 && s.len >= 6 && s.score >= 20, `손님을 태우면 칸과 점수가 는다 (${s.got}명, ${s.len}칸, ${s.score}점)`); check(s.lit > 0, `태울 때마다 집에 불이 켜진다 ${s.lit}/${s.homes}`); await snap('play');
  need = 3; await page.evaluate(() => { __lab.G.need = 3; }); s = await drive(14000, (q) => q.gate && q.mode === 'run'); check(s.gate, '정해진 만큼 태우면 차고지가 열린다'); check(s.lit >= s.homes * .9 || s.lit > 10, `온 동네에 불이 켜진다 ${s.lit}`); await snap('gate');
  s = await drive(16000, (q) => q.mode === 'done'); check(s.mode === 'done', `차고지에 들어가면 노선 끝 (${s.mode})`); await page.waitForTimeout(400); await shot('done');
  const sc = s.score; await page.locator('#c-acts button').first().click(); s = await st(); check(s.line === 1 && s.score >= sc && s.mode === 'ready', '다음 노선으로 점수가 이어진다');
  await page.evaluate(() => __lab.start(2)); await page.waitForTimeout(250); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(3400); s = await st(); check(s.mode === 'over', `물에 막히면 끝 (${s.mode})`); await shot('over');
  await page.locator('#c-acts button').first().click(); s = await st(); check(s.mode === 'ready' && s.score === 0, '다시 시작');
  // 끝난 뒤 방향만 밀어도 바로 다시 달린다
  await page.evaluate(() => __lab.start(2)); await page.waitForTimeout(150); await page.keyboard.press('ArrowUp'); for (let i = 0; i < 80 && (await st()).mode !== 'over'; i++) await page.waitForTimeout(50); await page.waitForTimeout(700); await page.keyboard.press('ArrowUp'); s = await st(); check(s.mode === 'run' && s.score === 0, `방향키로 바로 다시 (${s.mode})`);
  const r = await page.evaluate(() => [JSON.parse(localStorage['wonderlab:v1'])['snake-neon'].best?.score, +localStorage.wl_snake_best]); check(r[0] > 0 && r[0] === r[1], `기록 ${r}`);
  await page.locator('#b-lines').click(); await page.waitForTimeout(150); await shot('sheet'); await page.locator('#b-close').click();
}
