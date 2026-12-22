export async function play({ page, check, mobile, shot }) {
  const snap = async (t) => { await page.evaluate(() => { __lab.G.hold = 1; }); await shot(t); await page.evaluate(() => { __lab.G.hold = 0; }); };
  const st = () => page.evaluate(() => __lab.state());
  // 목표까지 가는 길을 찾아 진짜 키로 몬다
  const next = () => page.evaluate(() => { const s = __lab.state(), t = s.gate ? s.depot : s.food, N = 17, m = (v) => (v + N) % N; if (!t || s.mode !== 'run' && s.mode !== 'ready') return null; const body = new Set(s.body.slice(0, -1)), D = [['ArrowRight', 1, 0], ['ArrowLeft', -1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]], seen = new Set([s.head[1] * N + s.head[0]]); let q = [[s.head[0], s.head[1], null]]; while (q.length) { const n = []; for (const [x, y, f] of q) for (const d of D) { if (!f && d[1] === -s.dir[0] && d[2] === -s.dir[1]) continue; const a = m(x + d[1]), b = m(y + d[2]), k = b * N + a; if (seen.has(k) || body.has(k) || __lab.blocked(x + d[1], y + d[2])) continue; seen.add(k); const g = f || d; if (a === t[0] && b === t[1]) return g[0]; n.push([a, b, g]); } q = n; } return null; });
  let need = 7; const drive = async (ms, until) => { const t = Date.now(); let s; while (Date.now() - t < ms) { s = await st(); if (until(s)) return s; if (s.mode === 'over') { await page.locator('#c-acts button').first().click(); await page.evaluate((n) => { __lab.G.need = n; }, need); } const k = await next(); if (k) await page.keyboard.press(k); await page.waitForTimeout(18); } return st(); };
  let s = await st(); check(s.mode === 'ready', '출발 대기');
  if (mobile) { const b = await page.locator('#pad button').nth(2).boundingBox(); await page.touchscreen.tap(b.x + 20, b.y + 20); await page.waitForTimeout(80); check((await st()).mode === 'run', '화살표 버튼으로 출발'); }
  s = await drive(12000, (q) => q.got >= 2 && q.mode === 'run'); check(s.got >= 2 && s.len >= 6 && s.score >= 20, `손님을 태우면 칸과 점수가 는다 (${s.got}명, ${s.len}칸, ${s.score}점)`); await snap('play');
  need = 3; await page.evaluate(() => { __lab.G.need = 3; }); s = await drive(14000, (q) => q.gate && q.mode === 'run'); check(s.gate, '정해진 만큼 태우면 차고지가 열린다'); await snap('gate');
  s = await drive(16000, (q) => q.mode === 'done'); check(s.mode === 'done', `차고지에 들어가면 노선 끝 (${s.mode})`); await page.waitForTimeout(400); await shot('done');
  const sc = s.score; await page.locator('#c-acts button').first().click(); s = await st(); check(s.line === 1 && s.score >= sc && s.mode === 'ready', '다음 노선으로 점수가 이어진다');
  await page.evaluate(() => __lab.start(2)); await page.waitForTimeout(250); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(3400); s = await st(); check(s.mode === 'over', `물에 막히면 끝 (${s.mode})`); await shot('over');
  await page.locator('#c-acts button').first().click(); s = await st(); check(s.mode === 'ready' && s.score === 0, '다시 시작');
  const r = await page.evaluate(() => [JSON.parse(localStorage['wonderlab:v1'])['snake-neon'].best?.score, +localStorage.wl_snake_best]); check(r[0] > 0 && r[0] === r[1], `기록 ${r}`);
  await page.locator('#b-lines').click(); await page.waitForTimeout(150); await shot('sheet'); await page.locator('#b-close').click();
}
