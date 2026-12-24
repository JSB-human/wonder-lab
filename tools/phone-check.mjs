// 폰 첫 안내와 접어 둔 조작 점검: node phone-check.mjs [slug ...]
//
// 주소창이 있는 폰(390×664)과 작은 폰(320×568)에서 처음 여는 사람처럼 연다.
//  - 안내가 화면 아래쪽 절반 안팎에만 뜨고, 단추를 누르면 비켜나는지
//  - 접힌 화면에서 조작이 아래 막대와 겹치지 않고, ‘조절’을 누르면 펴지고 다시 접히는지
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..'), data = JSON.parse(readFileSync(join(HERE, 'phone.json'), 'utf8'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = createServer(async (q, r) => { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (/[\\/]$/.test(p)) p = join(p, 'index.html'); try { const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, slugs = (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(data)).filter((s) => data[s] || console.log(`${s}: 자기 시작 화면이 있어 건너뛰어요`));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const jobs = slugs.flatMap((s) => [[s, 390, 664], [s, 320, 568]]), bad = []; let ok = 0;
// 아래 막대나 조절 단추에 가운데가 가려진 조작을 찾는다
const covered = () => { const D = [...document.querySelectorAll('.wl-dock')].map((e) => e.getBoundingClientRect()), out = []; for (const e of document.querySelectorAll('button,a[href],input,select')) { if (e.closest('.wl-dock,.wl-drawer,.wl-intro,.k-strip,dialog') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width && D.some((d) => x > d.left && x < d.right && y > d.top && y < d.bottom)) out.push(e.id || e.textContent.trim().slice(0, 12)); } return out; };
await Promise.all(Array.from({ length: +process.env.QA_JOBS || 5 }, async () => {
  for (let j; (j = jobs.shift());) {
    const [s, width, height] = j, ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: 'ko-KR' }), page = await ctx.newPage(), no = (m) => { miss = true; bad.push(`${s} ${width}: ${m}`); }; let miss = false;
    page.setDefaultTimeout(8000); page.on('pageerror', (e) => no(`오류 ${e.message}`));
    try {
      await page.goto(`${base}/${s}/`, { waitUntil: 'load' }); await page.waitForTimeout(900);
      const box = await page.locator('#wl-intro').boundingBox();
      if (!box) no('첫 안내가 안 떠요'); else { if (box.height > height * .56) no(`안내가 화면을 ${Math.round(box.height / height * 100)}% 가려요`); await page.locator('#wl-intro button').tap(); await page.waitForTimeout(420); if (await page.locator('#wl-intro').isVisible()) no('안내가 안 닫혀요'); }
      let c = await page.evaluate(covered); if (c.length) no(`가려진 조작 ${c.join(', ')}`);
      if (data[s].fold) {
        const seen = () => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()).length, data[s].fold);
        if (await seen()) no('접히지 않은 칸이 있어요');
        await page.locator('.wl-tune button').tap(); await page.waitForTimeout(250); if (!await seen()) no('조절을 눌러도 안 펴져요');
        c = await page.evaluate(covered); if (c.length) no(`편 뒤 가려진 조작 ${c.join(', ')}`);
        await page.locator('.wl-tune button').tap(); await page.waitForTimeout(200); if (await seen()) no('다시 접히지 않아요');
      }
      if (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 1) no('가로로 넘쳐요');
    } catch (e) { no(e.message.split('\n')[0]); }
    if (!miss) ok++; await ctx.close();
  }
}));
await browser.close(); server.close();
console.log(bad.sort().join('\n')); console.log(`${ok}/${slugs.length * 2} 통과`); if (bad.length) process.exit(1);
