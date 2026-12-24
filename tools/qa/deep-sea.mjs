export async function play({ page, check, mobile, shot }) {
  const L = (f, a) => page.evaluate(f, a), wait = async (f, ms = 6000) => { try { await page.waitForFunction(f, null, { timeout: ms, polling: 60 }); return true; } catch { return false; } };
  // 물가에서 창을 누르면 뛰어든다
  { const g = await page.locator('#glass').boundingBox(), x = g.x + g.width * .5, y = g.y + g.height * .35; await page.waitForTimeout(900); await shot('leap'); if (mobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); check(await wait(() => __lab.sc.fu.uBub.value > .5, 1500), '풍덩 뛰어들면 물방울이 솟는다'); check(await wait(() => Math.abs(__lab.depth - 11) < .1, 4000), '뛰어들어 11m까지'); await shot('plunge'); await L(() => __lab.go(0, false)); await page.waitForTimeout(500); }
  // 실제 비율: 1m = 2px, 스크롤로 내려간다
  if (mobile) await L(() => scrollBy(0, 40)); else { await page.mouse.move(500, 300); await page.mouse.wheel(0, 40); }
  check(await wait(() => Math.abs(__lab.depth - 20) < 0.6), `40px = 20m (${await L(() => __lab.depth)})`);
  const n = await L(async () => { const d = await import('./data.js'); return [d.atm(10935), d.lightFrac(200), d.temperature(10935), d.COLUMN.length, d.THINGS]; }); check(Math.abs(n[0] - 1071.5) < 1 && Math.abs(n[1] - 0.01) < 0.001 && Math.abs(n[2] - 2.5) < 0.01 && n[3] === 29, `계산 ${n}`);
  // 키보드
  await page.keyboard.press('End'); check(await wait(() => __lab.depth === 10935), '바닥 도착'); check(await wait(() => !document.querySelector('#c-go').hidden), '도착 카드'); await page.waitForTimeout(1200); await shot('floor');
  await L(() => dispatchEvent(new Event('pagehide'))); check(await L(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['deep-sea'].best.depth) === 10935, '깊이 기록');
  // 기록장에서 뛰어 이동, 비추면 이름이 나온다
  await page.click('#b-book'); await page.click('#items [data-d="1500"]'); check(await wait(() => __lab.depth === 1500 && __lab.cur?.art === 'angler'), '1500m 이동'); check(await wait(() => __lab.found.has(1500) && document.querySelector('#c-name').textContent === '초롱아귀'), '초롱아귀 비추기'); await shot('angler');
  await L(() => { const s = __lab.sc.project(__lab.cur.actor.g.position.clone()), r = document.querySelector('#glass').getBoundingClientRect(); __lab.knock(r.left + (s.x + 1) / 2 * r.width, r.top + (1 - s.y) / 2 * r.height); }); check(await L(() => __lab.kick) === 'lunge', '창을 두드리면 초롱아귀가 달려든다'); await page.waitForTimeout(650); await shot('lunge'); await page.waitForTimeout(1500); check(await L(() => __lab.kick) === '', '제자리로 돌아간다');
  await page.click('#b-lamp'); await page.waitForTimeout(900); check(!(await L(() => __lab.lampOn)) && await L(() => __lab.sc.fu.uHalo.value.z > 0.8), '탐조등을 끄면 미끼가 빛난다'); await shot('glow');
  // 다른 곳을 비추면 못 찾고, 소나로는 드러난다
  await L(() => __lab.go(3200, false)); await page.waitForTimeout(700); check(!(await L(() => __lab.found.has(3200))), '꺼진 채로는 못 본다'); await page.click('#b-sonar'); check(await wait(() => __lab.found.has(3200)), '소나로 찾기'); await shot('sonar'); await page.click('#b-lamp');
  // 빛 방향은 손을 따른다
  const g = await page.locator('#glass').boundingBox(), x = g.x + g.width * 0.2, y = g.y + g.height * 0.3; if (mobile) await page.touchscreen.tap(x, y); else await page.mouse.move(x, y); check(await wait(() => __lab.aim.x < -0.5 && __lab.aim.y > 0.3, 2000), '탐조등 겨누기');
  // 자동 잠수와 멈춤
  await page.click('#b-auto'); const d0 = await L(() => __lab.depth); await page.waitForTimeout(700); check(await L(() => __lab.depth) > d0 + 6, '자동 잠수'); await page.click('#b-auto'); await page.waitForTimeout(80); const d1 = await L(() => __lab.depth); await page.waitForTimeout(200); check(await L(() => __lab.depth) === d1, '자동 잠수 멈춤');
  await L(() => __lab.go(980, false)); await page.waitForTimeout(900); await L(() => __lab.go(1008)); check(await wait(() => __lab.hush > 0, 4000), '1,000m에서 탐조등이 잠깐 꺼진다'); await page.waitForTimeout(1800); await shot('hush'); check(await L(() => __lab.lampOn) && await wait(() => __lab.hush <= 0, 7000), '다시 켜진다');
  const u = page.url(); await page.goto(u.split('#')[0] + '#3800m'); await page.reload(); check(await wait(() => __lab.depth === 3800), '깊이 링크'); check(await L(() => __lab.found.size) >= 2, '기록 남음'); await page.waitForTimeout(1800); await shot('titanic');
  if (mobile) for (const [w, h] of [[320, 640], [844, 390]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); await L(() => __lab.go(10935, false)); await page.waitForTimeout(2200); await shot(String(w)); check(await L(() => [...document.querySelectorAll('.cabin button')].filter((e) => e.offsetParent).every((e) => { const b = e.getBoundingClientRect(), k = document.querySelector('.wl-dock').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && b.height >= 36 && !(b.left < k.right && b.right > k.left && b.top < k.bottom && b.bottom > k.top); })), `${w} 잘림·가림`); }
}
