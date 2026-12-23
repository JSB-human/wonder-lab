// 홈 카드 그림: 실제 작품 화면을 찍어 thumb/<slug>.jpg (800×450) 로 저장한다. 메뉴 목록용 작은 그림 thumb/s/<slug>.webp (112×84), 첫 화면용 thumb/m/<slug>.webp (480×270) 도 함께 만든다.
//
//   node tools/thumb.mjs <slug ...>      설치된 Chrome 과 playwright-core 를 쓴다
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'thumb');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const click = (text, wait = 1500) => async (page) => { await page.getByRole('button', { name: text }).first().click(); await page.waitForTimeout(wait); };
const scroll = (y) => async (page) => { await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y); await page.waitForTimeout(1200); };
// 요소 둘레를 16:9 로 잘라 찍는다. w 는 잘라 낼 너비(px)
const around = (sel, w, before) => async (page) => {
  await before?.(page);
  const c = await page.evaluate((q) => { const e = document.querySelector(q); e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  await page.waitForTimeout(1200);
  const h = w * 9 / 16; return { x: Math.min(1280 - w, Math.max(0, c[0] - w / 2)), y: Math.min(720 - h, Math.max(0, c[1] - h / 2)), width: w, height: h };
};
const hide = (sel, wait = 300) => async (page) => { await page.addStyleTag({ content: `${sel}{display:none!important}` }); await page.waitForTimeout(wait); };
const circle = async (page) => { const P = (a, k = 1) => [640 + Math.cos(a) * 205 * k, 350 + Math.sin(a) * 205 * k]; await page.mouse.move(...P(-1.5)); await page.mouse.down(); for (let i = 1; i <= 90; i++) await page.mouse.move(...P(-1.5 + i / 90 * 6.283, 1 + Math.sin(i / 9) * 0.012)); await page.mouse.up(); await page.waitForTimeout(1600); };
// 시작 카드가 그림을 가리는 작품, 눌러야 볼거리가 나오는 작품, 일부만 크게 보여 줄 작품
const PREP = {
  'tetris-neon': hide('.card'), 'flappy-cyber': hide('.card'), 'whack-mole': click('밭으로 가기', 5200),
  'space-invaders': click('연못으로', 2600), 'dino-jump': click('달리기', 900), 'raycast-3d': click('들어가기', 6500), 'pong-ai': click(/총무님/, 3600),
  'lightning-lab': async (p) => { await p.mouse.click(794, (await p.evaluate(() => __lab.hy())) + 14); await p.waitForTimeout(290); },
  // 큰 볼거리가 있는 순간에서 조작부를 가리고 찍는다
  'deep-sea': async (p) => { await p.evaluate(() => { __lab.go?.(1500); scrollTo(0, 3000); }); await p.waitForTimeout(3500); return { x: 60, y: 40, width: 960, height: 540 }; },
  'cosmic-zoom': async (p) => { await p.evaluate(() => { __lab.exp = 7.2; }); await p.waitForTimeout(3500); },
  'gravity-tunnel': async (p) => { await p.waitForFunction(() => __lab.open === 1); await p.focus('#lever'); await p.keyboard.press('Enter'); await p.waitForTimeout(3200); await p.addStyleTag({ content: 'h1, h1 + p { visibility: hidden !important; }' }); return { x: 70, y: 50, width: 800, height: 450 }; },
  'asteroid': hide('.panel, .tools, header', 2200), 'spend-100t': hide('.shelf, .receipt, .tools, .cap', 2200),
  'alchemy': async (p) => { await hide('.wl-dock')(p); return { x: 0, y: 0, width: 850, height: 478 }; },
  'password-crack': async (p) => { await p.fill('#pw', 'sarang950315'); await p.press('#pw', 'Enter'); await p.waitForTimeout(2200); },
  'while-here': async (p) => { await p.getByRole('button', { name: '한국' }).first().click(); await p.waitForTimeout(3500); },
  'life-weeks': async (p) => { await p.evaluate(() => { document.querySelector('#slip').style.display = 'none'; }); await p.waitForTimeout(3500); },
  'illusions': async () => ({ x: 0, y: 40, width: 1130, height: 636 }),
  'worst-ui': async () => ({ x: 20, y: 20, width: 1180, height: 664 }),
  'perfect-circle': circle
};

const server = createServer(async (req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (/[\\/]$/.test(p)) p = join(p, 'index.html');
  try { const body = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(body); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, jobs = process.argv.slice(2);
if (!jobs.length) { console.log('찍을 작품 이름을 적어 주세요.'); process.exit(1); }
for (const d of ['s', 'm']) await mkdir(join(OUT, d), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let slug; (slug = jobs.shift());) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'ko-KR' });
    page.setDefaultTimeout(6000);
    try {
      await page.goto(`${base}/${slug}/`, { timeout: 20000 });
      await page.addStyleTag({ content: '.wl-dock,.wl-toast{display:none!important}' });
      await page.waitForTimeout(2500);
      const clip = await PREP[slug]?.(page);
      const png = (await page.screenshot(clip ? { clip } : {})).toString('base64');
      const jpg = await page.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = 800; c.height = 450; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 800, 450); const s = document.createElement('canvas'); s.width = 112; s.height = 84; const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 100, 0, 600, 450, 0, 0, 112, 84); const m = document.createElement('canvas'); m.width = 480; m.height = 270; const r = m.getContext('2d'); r.imageSmoothingQuality = 'high'; r.drawImage(c, 0, 0, 480, 270); return [c.toDataURL('image/jpeg', 0.8), s.toDataURL('image/webp', 0.75), m.toDataURL('image/webp', 0.75)].map((u) => u.split(',')[1]); }, png);
      await writeFile(join(OUT, `${slug}.jpg`), Buffer.from(jpg[0], 'base64')); await writeFile(join(OUT, 's', `${slug}.webp`), Buffer.from(jpg[1], 'base64')); await writeFile(join(OUT, 'm', `${slug}.webp`), Buffer.from(jpg[2], 'base64'));
    } catch (e) { console.log(`실패 ${slug}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
    await page.close();
  }
}));
await browser.close(); server.close();
