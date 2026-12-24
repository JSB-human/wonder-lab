// 여덟 단계를 처음부터 끝까지 실제 조작으로 통과한다
export async function play({ page, check, mobile, shot, small = false }) {
  const s = () => page.evaluate(() => window.__lab.s), at = (n) => page.waitForFunction((k) => window.__lab.s.stage === k, n), pause = (ms) => page.waitForTimeout(ms);
  const press = async (sel) => (mobile ? page.tap(sel) : page.click(sel));
  check((await page.innerText('body')).includes('진짜 가입이 아닙니다'), '가짜 가입 안내');
  if (!mobile) { await page.click('#ad-x'); await page.waitForTimeout(850); check(!(await page.innerText('#ad-t')).includes('1,000,000'), '알림창은 또 뜬다'); }
  // 버튼이 아닌 곳을 눌러도 그 자리에 도장이 찍히고 도우미가 대꾸한다
  const hi = await page.innerText('#say'), para = await page.locator('.intro__p').boundingBox(), poke = (x, y) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); await poke(para.x + 40, para.y + 24); await pause(90);
  check(await page.evaluate(() => __lab.count.ink === 1 && document.querySelectorAll('.ink').length === 1), '빈 곳에 도장'); check((await page.innerText('#say')) !== hi && (await s()).stage === -1, '도우미 대꾸'); await shot('0');
  await press('#start-btn'); await at(0);
  // 1. 슬롯: 화면의 숫자를 보고 멈춘다 (한 번은 일부러 틀리고 다시)
  const code = await page.innerText('#s1-target');
  const hit = (i, want, same = true) => page.evaluate(([k, d, ok]) => new Promise((r) => { const st = document.querySelector(`#slot-d${k} .strip`), H = st.firstChild.offsetHeight; const f = () => { const y = -new DOMMatrix(getComputedStyle(st).transform).m42, v = ((Math.round((y - H / 2) / H * 100) / 100 - 2) % 10 + 10) % 10; if (Number.isInteger(v) && (v === d) === ok) { document.querySelector(`[data-slot-btn="${k}"]`).click(); r(); } else requestAnimationFrame(f); }; f(); }), [i, want, same]);
  await pause(300); await shot('1'); await hit(0, +code[0], false); check((await s()).rage === 1, '틀리면 빡침'); await press('[data-slot-btn="0"]'); for (let i = 0; i < 4; i++) await hit(i, +code[i]); await pause(500); await shot('1ok'); await at(1);
  // 2. 전화번호: 손잡이를 끌고 버튼으로 맞춘다
  const [, a, b] = (await page.innerText('#s2p-target')).split('-').map(Number); await pause(300); await press('#s2p-submit'); check((await page.innerText('#say')).includes('번호가 달라요'), '틀린 번호 안내');
  await page.fill('#s2p-a', String(9999 - a - 2 > 0 ? 9999 - a - 2 : 9999 - a + 2)); await page.fill('#s2p-b', String(Math.round(1000 * Math.sqrt(b / 9999)))); await shot('2');
  for (const [k, want] of [['a', a], ['b', b]]) for (let n = 0; n < 24; n++) { const now = +(await page.innerText('#s2p-now')).split('-')[k === 'a' ? 1 : 2]; if (now === want) break; await page.focus(`[data-phone="${k}"][data-dir="${now < want ? 1 : -1}"]`); for (let q = 0; q < Math.abs(want - now) && q < 12; q++) await page.keyboard.press('Enter'); }
  await press('#s2p-submit'); await at(2);
  // 3. 비밀번호: 규칙이 바뀐다
  const day = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][new Date().getDay()], yy = String(new Date().getFullYear()).slice(-2); let left = 25 - [...yy].reduce((n, d) => n + +d, 0), rest = ''; while (left > 0) { const d = Math.min(9, left); rest += d; left -= d; }
  await page.fill('#s2-input', 'Abcdef1'); await pause(350); await shot('3'); const pw = `A라면${day}${rest}x${yy}`; await page.fill('#s2-input', `${pw}!`); check((await page.innerText('#say')).includes('바뀌었어요'), '규칙 변경'); await pause(200); await shot('3b'); await page.fill('#s2-input', `${pw}!!`); await at(3);
  // 4. 시소: 화살표를 눌러 구슬을 세운다
  await pause(360); await shot('4'); let held = 0; const t0 = Date.now(); while ((await s()).stage === 3 && Date.now() - t0 < 14000) { const v = await s(); if (v.done === 4) { await pause(100); continue; } const want = Math.max(-0.2, Math.min(0.2, (0.73 - v.pos) * 1.5 - v.vel * 1.3)), d = want - v.tilt > 0.02 ? 1 : want - v.tilt < -0.02 ? -1 : 0; if (d !== held) { if (held) await page.keyboard.up(held > 0 ? 'ArrowRight' : 'ArrowLeft'); if (d) await page.keyboard.down(d > 0 ? 'ArrowRight' : 'ArrowLeft'); held = d; } await pause(16); } await at(4);
  // 5. 로봇 확인
  const ANS = [['솜 1kg', '둘이 똑같다'], ['로봇이라면', '아니오'], ['가장 큰 수', '0.9'], ['바나나', '2번'], ['고양이', '고양이'], ['전날', '12월'], ['거꾸로', '토마토'], ['신호등', '보라'], ['로봇 아닌', '3번']];
  await pause(200); await shot('5'); for (let i = 0; i < 3; i++) { const v = await s(), q = await page.innerText('#s5c-q'), o = q.includes('빡침') ? String(v.rage + 1) : q.includes('몇 번째') ? `${v.solved + 1}번째` : ANS.find(([k]) => q.includes(k))[1]; await press(`#s5c-opts [data-o="${o}"]`); } await at(5);
  // 6. 약관: 끝까지 내리고, 이중부정을 풀고, 세 번 피하는 버튼을 누른다
  await pause(150); await shot('6'); check(await page.isDisabled('#s4-submit'), '읽기 전에는 잠김'); await page.evaluate(() => { const t = document.querySelector('#s4-tos'); t.scrollTop = t.scrollHeight; }); await page.waitForFunction(() => !document.querySelector('#s4-submit').disabled); for (const c of ['#s4-c1', '#s4-c2', '#s4-c3']) await press(c);
  await page.locator('#s4-arena').scrollIntoViewIfNeeded(); await pause(400);
  for (let i = 0; i < 9 && (await s()).done === 5; i++) { const r = await page.locator('#s4-submit').boundingBox(); if (mobile) await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); else { await page.mouse.move(5, 5); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.up(); } if (i === 1) await shot('6run'); await pause(i > 2 ? 650 : 230); } await at(6);
  // 7. 날짜: 끌어서 크게 옮기고 화살표로 맞춘다
  await pause(480); const [Y, M, D] = (await page.innerText('#s5-target')).match(/\d+/g).map(Number), goal = Math.round((Date.UTC(Y, M - 1, D) - Date.UTC(1900, 0, 1)) / 864e5), val = async () => +(await page.getAttribute('#s5-drum', 'aria-valuenow')); const dr = await page.locator('#s5-drum').boundingBox(); await page.mouse.move(dr.x + 200, dr.y + dr.height - 8); await page.mouse.down(); await page.mouse.move(dr.x + 200, dr.y + 10, { steps: 6 }); await page.mouse.up(); check(await val() > 20, `끌어서 이동 ${await val()}`); await shot('7');
  await page.focus('#s5-drum'); await page.evaluate((g) => { const d = document.querySelector('#s5-drum'), key = (k) => d.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); for (let i = 0; i < 900; i++) { const x = g - +d.getAttribute('aria-valuenow'); if (!x) break; key(Math.abs(x) >= 365 ? (x > 0 ? 'PageUp' : 'PageDown') : x > 0 ? 'ArrowUp' : 'ArrowDown'); } }, goal); check(await val() === goal, '날짜 맞춤'); await press('#s5-confirm'); await at(7);
  // 8. 도망가는 버튼 다섯 번
  await pause(400); await page.locator('#s6-arena').scrollIntoViewIfNeeded(); for (let i = 0; i < 40 && (await s()).done === 7; i++) { const r = await page.locator('#s6-real-btn').boundingBox(); if (mobile) await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); else { await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 2 }); await page.mouse.down(); await page.mouse.up(); } if (i === 2) await shot('8'); await pause(190); }
  check((await s()).done === 8 && !(await s()).finished, '마지막 단추를 누르면 무너지는 장면부터'); await pause(700); await shot('fall');
  await page.waitForFunction(() => window.__lab.s.finished); await pause(2600); await shot('cert');
  check(await page.evaluate(() => __lab.count.fell === 1 && __lab.count.gag > 0 && getComputedStyle(document.querySelector('#v-stamp')).visibility === 'visible' && getComputedStyle(document.querySelector('#helper .face')).visibility === 'visible' && document.querySelector('.next').textContent.length > 8), '무너진 뒤 확인서에 등급 도장과 다음 목표'); const best = await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['worst-ui'].best); check(best.v === 2 && best.splits.length === 8 && best.grade && best.time && best.rage >= 2, `기록 ${JSON.stringify(best)}`);
  check(!JSON.stringify(await page.evaluate(() => ({ ...localStorage }))).includes('라면'), '입력값을 저장하지 않음'); if (small) return;
  await press('#v-restart'); await page.waitForFunction(() => window.__lab?.s.stage === -1); check((await page.innerText('#intro-best')).includes(best.time), '다시 시작하면 최고 기록 표시');
}
