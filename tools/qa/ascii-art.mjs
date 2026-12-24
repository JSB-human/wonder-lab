export async function play({ page, check, mobile, shot }) {
  const st = () => page.evaluate(() => { const L = window.__lab, p = L.page; return { done: L.done, row: L.row, rows: p.rows, cols: p.cols, n: p.count, t: L.text() }; });
  // 치는 도중 종이를 누르면 빨라져 곧 끝난다
  await page.click('#b-again'); await page.waitForTimeout(700); const a = await st(); check(!a.done && a.row > 0 && a.row < a.rows, '한 줄씩 치지 않음 ' + a.row); await shot('typing');
  const pt = await page.evaluate(() => [window.__lab.L.cx, window.__lab.L.plat - 90]); await page.mouse.click(...pt); await page.waitForFunction(() => window.__lab.done, null, { timeout: 2200 }).catch(() => check(false, '빨리 치기 실패'));
  // 다 치면 그림이 깨어나 글자가 바뀌고, 손끝을 본다
  await page.waitForFunction(() => window.__lab.S.wake >= 1); check(await page.evaluate(async () => { const a = window.__lab.text(); await new Promise((r) => setTimeout(r, 900)); return a !== window.__lab.text(); }), '살아 움직이지 않음');
  const pp = await page.evaluate(() => { const { paper, L } = window.__lab; return [paper.x + 24, L.plat - 60]; }); await page.mouse.move(...pp); await page.waitForTimeout(500); check(await page.evaluate(() => window.__lab.S.lx) < -0.5, '손끝을 보지 않음');
  // 톡 치면 활자가 튀어 떨어지고 타자기가 다시 채운다
  await page.mouse.click(...pt); const g = await page.evaluate(() => [window.__lab.gone, window.__lab.fall, window.__lab.S.poke]); check(g[0] > 5 && g[1] > 5 && g[2] > 0.5, '활자가 튀지 않음 ' + g); await shot('pop'); await page.waitForFunction(() => window.__lab.gone === 0 && window.__lab.fall === 0, null, { timeout: 5000 }).catch(() => check(false, '빈칸을 다시 채우지 못함'));
  // 꾹 누르면 원본
  await page.mouse.move(...pt); await page.mouse.down(); await page.waitForTimeout(700); check(await page.evaluate(() => window.__lab.hold) > 0.8, '원본 비치기'); await shot('hold'); await page.mouse.up();
  // 명암: 어두운 곳에 더 진한 글자가 온다(공 그림의 밝은 쪽과 어두운 쪽, 잉크를 실제로 재서 비교)
  for (const set of ['mark', 'han', 'duo']) { await page.click(`#sets [data-k=${set}]`); await page.click('#arts [data-k="3"]'); const r = await page.evaluate(() => { const L = window.__lab, c = L.sheet(), x = c.getContext('2d'), m = (u, v) => { const d = x.getImageData(c.width * u, c.height * v, c.width * 0.1, c.height * 0.1).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return s / d.length * 4; }; return [m(0.3, 0.22), m(0.62, 0.66)]; }); check(r[0] > r[1] + 45, `${set} 명암 ${r.map(Math.round)}`); }
  // 글: 내 문장 채우기
  await page.click('#tabs [data-m=text]'); await page.click('#sets [data-k=my]'); await page.fill('#text', '봄날'); await page.fill('#my', '사랑해'); await page.waitForTimeout(400); const t = await st(); check(/^[사랑해\u3000\n]+$/.test(t.t) && t.t.includes('사랑해사랑해'), '문장 채우기'); await shot('my');
  // 전각 줄 너비, 촘촘함
  await page.click('#sets [data-k=mark]'); await page.evaluate(() => { const e = document.querySelector('#cols'); e.value = 120; e.dispatchEvent(new Event('input')); }); await page.waitForTimeout(300); const d = await st(); check(d.cols === 120 && d.t.split('\n').every((l) => l.length <= 120), '글자 수');
  // 사진: 기기 안에서 만든 파일을 넣는다
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#999'; x.fillRect(0, 0, 300, 200); x.fillStyle = '#555'; x.fillRect(150, 0, 150, 200); return c.toDataURL().split(',')[1]; });
  await page.setInputFiles('#file', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('#cols').dispatchEvent(new Event('input'))); await page.waitForTimeout(300);
  const f = await st(), l = f.t.split('\n')[5] || ''; check(f.done && l.slice(0, 40).trim().length < 6 && l.slice(70, 110).trim().length > 30, '사진 변환 ' + l);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#b-txt')]); check(dl.suggestedFilename().endsWith('.txt'), 'txt 저장'); check(await page.evaluate(() => JSON.parse(localStorage.getItem('wonderlab:v1'))['ascii-art'].best.chars > 500), '기록');
}
