export async function play({ page, check, mobile, shot }) {
  const S = () => page.evaluate(() => ({ n: __lab.list.length, best: __lab.best, found: __lab.found, pops: __lab.pops, held: __lab.blow.b?.r || 0 }));
  // 간섭색 표: 두께 0 은 검고, 광학 두께 140nm 는 희고, 280nm 는 녹색이 지워져 자주색
  const c = await page.evaluate(() => { const at = (d) => { const i = Math.round(d / __lab.OPD * 511) * 3; return [...__lab.table.slice(i, i + 3)]; }; return [at(0), at(140), at(280)]; });
  check(Math.max(...c[0]) < 0.01 && Math.min(...c[1]) > 0.8 && c[2][1] < c[2][0] && c[2][1] < c[2][2], '간섭색 ' + JSON.stringify(c));
  const x = mobile ? 190 : 420, y = mobile ? 480 : 560; await page.evaluate(() => { __lab.list.length = 0; __lab.wind = 0.1; });
  // 바쁜 컴퓨터에서는 기다림이 길어져 방울이 한계를 넘어 터진다. 크기 기록만 보려고 한계를 늘린다
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(60); await page.evaluate(() => { __lab.blow.lim = 40; }); await page.waitForTimeout(700); const a = await S(); await page.waitForTimeout(900); const b = await S(); await shot('blow'); await page.mouse.up(); await page.waitForTimeout(300);
  check(a.held > 2 && b.held > a.held + 1, `방울이 커지지 않음 ${a.held} ${b.held}`); const d = await S(); check(d.best > 9 && Math.abs(d.best - b.held * 2) < 4, `크기 기록 ${d.best}`);
  // 누르면 터진다
  const q = await page.evaluate(() => { const L = __lab.list, b = L.find((v) => v.mine && v.r > 4.4); for (let i = L.length - 1; i >= 0; i--) if (L[i] !== b && L[i].in !== b) L.splice(i, 1); return __lab.scr(b); }); // 앞을 지나가던 방울이 대신 눌리지 않게 치운다
  await page.mouse.click(q.x, q.y); await page.waitForTimeout(500); { const p1 = await S(), still = await page.evaluate(() => __lab.list.some((v) => v.r > 4.4 && v.mine && !v.pop)); check(p1.pops > d.pops && !still, `눌러 터뜨리기 실패 ${d.pops} ${p1.pops} ${still}`); }
  // 큰 방울 속에는 작은 방울이 들어 있고, 터뜨리면 쏟아져 나온다
  { await page.evaluate(() => { __lab.list.length = 0; const A = __lab.add({ x: 0, y: 5, z: 6, r: 7, d: 620, tau: 60, mine: true, age: 1 }); for (let i = 0; i < 4; i++) __lab.add({ in: A, r: 1, ox: 0.1 * i, oy: -0.4, oz: 0, d: 500, age: 1, tau: 60, x: 0, y: 5, z: 6 }); }); await page.waitForTimeout(400); await shot('nest'); const far = await page.evaluate(() => { const A = __lab.list[0]; return Math.max(...__lab.list.filter((v) => v.in === A).map((v) => Math.hypot(v.x - A.x, v.y - A.y) + v.r - A.r)); }); check(far < 0.5, `안쪽 방울이 밖으로 나옴 ${far}`); const m = await page.evaluate(() => __lab.scr(__lab.list[0])); await page.mouse.click(m.x, m.y + 4); await page.waitForTimeout(260); await shot('pour'); const s = await S(); check(s.found.includes('nest'), '방울 속 방울 관찰'); const o = await page.evaluate(() => [__lab.list.filter((v) => Math.abs(v.r - 1) < 0.01 && !v.in).length, __lab.bows.length]); check(o[0] === 4 && o[1] >= 1, `작은 방울이 쏟아지지 않음 ${o}`); }
  // 빈 곳을 톡 누르면 작은 방울이 우르르
  { await page.evaluate(() => { __lab.list.length = 0; }); await page.mouse.click(x, y); await page.waitForTimeout(450); const n = (await S()).n; check(n >= 6, `톡 불기 ${n}`); await shot('puff'); }
  // 쓸면 줄줄이
  let e; for (let k = 0; k < 4; k++) { await page.mouse.move(30, y); await page.mouse.down(); for (let i = 0; i < 34; i++) { await page.mouse.move(30 + i * (mobile ? 10 : 30), y - Math.sin(i / 5) * 60); await page.waitForTimeout(24); } await page.mouse.up(); e = await S(); if (e.n >= 6) break; } check(e.n >= 6, `쓸어 불기 ${e.n}`); await shot('stream');
  // 쌍둥이 방울의 막 각도 120도
  await page.evaluate(() => { __lab.list.length = 0; const A = __lab.add({ x: -5, y: 6, z: 6, r: 6, d: 620, tau: 60, mine: true }), B = __lab.add({ x: 3, y: 7, z: 6, r: 4.2, d: 520, tau: 60 }); A.mate = B; B.mate = A; }); await page.waitForTimeout(700); await shot('twin');
  const t = await page.evaluate(() => { const [A, B] = __lab.list, D = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z); return Math.acos((A.r ** 2 + B.r ** 2 - D * D) / (2 * A.r * B.r)) * 57.2958; }); check(Math.abs(t - 60) < 3, `쌍둥이 각도 ${t}`);
  // 너무 오래 불면 터진다, 수첩, 저장
  await page.evaluate(() => { __lab.list.length = 0; }); const z0 = (await S()).pops; await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(4600); await page.mouse.up(); check((await S()).pops > z0, '한계에서 터지지 않음');
  await page.click('#b-note'); await page.waitForTimeout(150); await shot('note'); await page.click('#b-shut'); check(await page.evaluate(() => JSON.parse(localStorage.getItem('wl_bubble')).b === __lab.best), '저장 실패');
}
