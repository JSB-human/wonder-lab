export async function play({ page, check, shot, mobile }) {
  const st = () => page.evaluate(() => { const { S, sel, hint } = window.__lab; return { v: S.v, sol: S.sol, given: S.given, N: S.N, done: S.done, memo: S.memo, sel, hint: hint && { n: hint.n, len: hint.pages.length }, hints: S.hints }; });
  const tap = (q, n = 0) => page.evaluate(([q, n]) => document.querySelectorAll(q)[n].click(), [q, n]);
  // 판마다 해가 하나이고, 설명할 수 있는 방법만으로 끝까지 풀리는지
  const bad = await page.evaluate(() => { const L = window.__lab, out = []; for (const N of [4, 6, 9]) for (const h of [false, true]) for (let s = 1; s <= 12; s++) { const p = L.make(N, h, s * 77); if (L.countSolutions(N, p.given, 3) !== 1) out.push(`해 ${N}${h}${s}`); const r = L.logicSolve(N, p.given, h); if (!r || r.v.some((x, i) => x !== p.sol[i])) out.push(`논리 ${N}${h}${s}`); const v = p.given.slice(); for (let q; (q = L.nextStep(N, v));) { if (p.sol[q.cell] !== q.d) { out.push(`힌트 ${N}${h}${s}`); break; } v[q.cell] = q.d; } if (v.includes(0)) out.push(`멈춤 ${N}${h}${s}`); } return out; });
  check(!bad.length, bad.slice(0, 4).join(', '));
  // 누르기, 겹침, 되돌리기, 메모
  await page.evaluate(() => window.__lab.begin(6, false, 1234)); let s = await st(); const e = s.v.indexOf(0), wrong = s.v.find((x, i) => x && Math.floor(i / 6) === Math.floor(e / 6) && x !== s.sol[e]);
  await page.locator('.c').nth(e).click(); await page.locator(`.key[data-d="${wrong}"]`).click(); check((await st()).v[e] === wrong && await page.locator('.c.bad').count() === 1, '겹침 표시'); await page.click('#b-undo'); check((await st()).v[e] === 0, '되돌리기');
  await page.click('#b-memo'); await page.locator('.key[data-d="2"]').click(); check((await st()).memo[e] === 2, '메모'); await page.click('#b-memo');
  for (let i = 0; i < 36; i++) if (!s.given[i]) { await tap('.c', i); await tap(`.key[data-d="${s.sol[i]}"]`); }
  check((await st()).done, '6×6 완성'); await page.waitForTimeout(1300); await shot('done'); await page.waitForSelector('#sheet[open]'); await page.waitForTimeout(300); await shot('sheet');
  check(await page.evaluate(() => window.WonderLab.load()['sudoku-mini'].best.done >= 1), '기록');
  // 9×9 촘촘한 판을 키보드와 힌트만으로
  await page.locator('[data-k="9h"]').click(); await page.evaluate(() => window.__lab.begin(9, true, 1)); await page.waitForTimeout(300); await shot('nine'); await page.keyboard.press('ArrowRight'); 
  for (let k = 0, long = false; k < 70 && !(await st()).done; k++) { await tap('#b-hint'); let h = (await st()).hint; check(!!h, '힌트 나옴'); if (!long && h.len > 1) { long = true; await shot('hint'); } while (h && h.n < h.len - 1) { await tap('#b-step'); h = (await st()).hint; } await tap('#b-step'); }
  check((await st()).done, '힌트만으로 9×9 완성');
  await page.evaluate(() => { document.querySelector('#sheet').close(); window.__lab.begin(9, true, 5); }); await page.waitForTimeout(2500); await page.evaluate(() => document.querySelector('#sheet').close());
  // 틀린 칸을 짚어 준다
  s = await st(); const z = s.v.indexOf(0), w = s.sol[z] % 9 + 1; await page.evaluate(([z, w]) => { window.__lab.pick(z); window.__lab.put(w); }, [z, w]); await page.click('#b-hint'); check((await st()).sel === z, '틀린 칸 짚기'); await page.click('#b-step'); check((await st()).v[z] === 0, '틀린 칸 지우기');
  if (mobile) for (const [w, h] of [[320, 568], [390, 664]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250); await page.click('#b-hint'); await shot(`w${w}`); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.acts').getBoundingClientRect().bottom <= innerHeight - 60 && document.querySelector('#grid').getBoundingClientRect().width >= 200), `${w} 폭 배치`); }
  await page.addInitScript(() => localStorage.setItem('wl_sudoku_save', '{"N":9,"v":[1')); await page.reload(); await page.waitForTimeout(400); check((await st())?.N === 6, '깨진 저장값');
}
