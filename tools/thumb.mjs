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
  'lightning-lab': async (p) => { await p.addStyleTag({ content: '.bar, #b-mute { visibility: hidden !important; }' }); await p.mouse.click(820, (await p.evaluate(() => __lab.hy())) + 34); await p.evaluate(() => new Promise((r) => { const raf = window.requestAnimationFrame.bind(window), f = () => { if (__lab.state.flash > 0.5) raf(() => { window.requestAnimationFrame = () => 0; r(); }); else raf(f); }; f(); })); },
  // 큰 볼거리가 있는 순간에서 조작부를 가리고 찍는다
  'deep-sea': async (p) => { await p.evaluate(() => { __lab.go?.(1500); scrollTo(0, 3000); }); await p.waitForTimeout(3500); return { x: 60, y: 40, width: 960, height: 540 }; },
  'cosmic-zoom': async (p) => { await p.evaluate(() => { __lab.exp = __lab.AT[__lab.OBJECTS.findIndex((o) => /궁수자리/.test(o.name))]; }); await p.waitForTimeout(3500); },
  'gravity-tunnel': async (p) => { await p.waitForFunction(() => __lab.open === 1); await p.focus('#lever'); await p.keyboard.press('Enter'); await p.waitForTimeout(3200); await p.addStyleTag({ content: 'h1, h1 + p { visibility: hidden !important; }' }); return { x: 70, y: 50, width: 800, height: 450 }; },
  'asteroid': hide('.panel, .tools, header', 2200), 'spend-100t': hide('.shelf, .receipt, .tools, .cap', 2200),
  'alchemy': async (p) => { await hide('.wl-dock')(p); return { x: 0, y: 0, width: 850, height: 478 }; },
  'password-crack': async (p) => { await p.click('[data-example="qwer1234"]'); await p.waitForFunction(() => __lab.s.phase === 'done' && __lab.s.open > 0.93, null, { timeout: 12000 }); },
  'while-here': async (p) => { await p.click('[data-group=korea]'); await p.waitForTimeout(1500); await p.click('[data-row="3"]'); await p.waitForTimeout(2500); await p.click('[data-offset="31536000"]'); await p.waitForFunction(() => __lab.s.stage.train, null, { timeout: 12000 }); await p.waitForTimeout(700); },
  'life-weeks': async (p) => { await p.reload(); await p.addStyleTag({ content: '.wl-dock,.wl-toast{display:none!important}' }); await p.waitForFunction(() => window.__lab && !__lab.intro, null, { timeout: 12000 }); await p.waitForTimeout(650); },
  'illusions': async (p) => { await p.click('#n-a [data-a="0"]'); await p.waitForFunction(() => __lab.S[0].v === 100, null, { timeout: 12000 }); await p.waitForTimeout(260); },
  'worst-ui': async () => ({ x: 20, y: 20, width: 1180, height: 664 }),
  'perfect-circle': circle,
  'audio-illusions': async (p) => { await p.mouse.click(420, 330); await p.waitForTimeout(2600); },
  'aurora-wind': async (p) => { await p.addStyleTag({ content: '.desk, .line, #b-mute { visibility: hidden !important; }' }); await p.mouse.move(200, 260); await p.mouse.down(); for (let k = 0; k < 9 && !(await p.evaluate(() => __lab.state.blow > 0)); k++) for (let i = 0; i <= 30; i++) { await p.mouse.move(k % 2 ? 900 - i * 23 : 210 + i * 23, 260 + 80 * Math.sin(i * 0.3 + k)); await p.waitForTimeout(12); } await p.mouse.up(); await p.waitForTimeout(1300); },
  'chaos-pendulum': async (p) => { await p.waitForFunction(() => __lab.state.splitAt > 0 && __lab.state.simT > __lab.state.splitAt + 1.15, null, { polling: 20, timeout: 20000 }); await p.addStyleTag({ content: 'body * { visibility: hidden !important; } #c { visibility: visible !important; }' }); const q = await p.evaluate(() => __lab.state.paper); return { x: Math.round(Math.max(0, Math.min(160, q.x + q.s / 2 - 560))), y: 46, width: 1120, height: 630 }; },
  'chladni-art': async (p) => { await p.evaluate(() => { __lab.S.auto = false; __lab.strike([.42, -.36]); }); await p.waitForFunction(() => __lab.glint); await p.waitForTimeout(420); return { x: 111, y: 160, width: 640, height: 360 }; },
  'cloud-maker': async (p) => { await p.mouse.move(560, 300); await p.mouse.down(); await p.waitForFunction(() => __lab.state.storm > 0.9, null, { timeout: 25000 }); await p.waitForTimeout(1500); await p.mouse.up(); await p.waitForFunction(() => __lab.state.bow > 0.8, null, { timeout: 25000 }); await p.addStyleTag({ content: '.pad, #b-mute { visibility: hidden !important; }' }); await p.waitForTimeout(300); },
  'coral-reef': async (p) => { await p.addStyleTag({ content: '.bar, .card, #b-mute { visibility: hidden !important; }' }); await p.mouse.move(560, 250); await p.mouse.down(); await p.waitForFunction(() => __lab.life.manta && Math.abs(__lab.life.manta.x - __lab.cam) < 170, null, { timeout: 25000 }); },
  'domino-chain': async (p) => { await p.evaluate(() => { __lab.load('spiral'); __lab.setScale(1); __lab.push(0); }); await p.waitForFunction(() => __lab.show > 1.0, null, { polling: 16, timeout: 25000 }); await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' }); return { x: 200, y: 76, width: 880, height: 495 }; },
  'drum-machine': async (p) => { for (const i of [1, 7, 2, 4, 6, 5]) { await p.locator('.track').nth(i).click(); await p.waitForTimeout(120); } await p.waitForFunction(() => __lab.full === 1, null, { timeout: 9000 }); await p.waitForTimeout(140); const b = await p.locator('.screen').boundingBox(), w = b.width + 24; return { x: b.x - 12, y: Math.max(0, b.y - 56), width: w, height: w * 9 / 16 }; },
  'fluid-ink': async (p) => { await p.evaluate(() => __lab.plunge(1)); await p.waitForTimeout(330); },
  'l-system': async (p) => { await p.waitForFunction(() => !__lab.S.intro); await p.evaluate(() => { __lab.S.season = .4; __lab.callBird(); }); await p.waitForTimeout(3200); await p.evaluate(() => { __lab.S.season = .4; }); await p.mouse.click(420, 150); await p.waitForTimeout(420); },
  'lofi-mixer': async (p) => { await p.mouse.click(900, 480); await p.waitForTimeout(1900); const w = await p.evaluate(() => __lab.spot('rain')), P = (a) => [w[0] - 60 + Math.sin(a) ** 3 * 84, w[1] + 46 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 5.4]; await p.mouse.move(...P(0)); await p.mouse.down(); for (let i = 1; i <= 60; i++) await p.mouse.move(...P(i / 60 * 6.283)); await p.mouse.up(); await p.mouse.move(640, 20); await p.evaluate(() => { __lab.train = 0; }); await p.waitForTimeout(4300); await p.addStyleTag({ content: '.top, .bar { visibility: hidden !important; }' }); return { x: 80, y: 40, width: 1120, height: 630 }; },
  'newton-cradle': async (p) => { await p.evaluate(() => { __lab.mat = 1; __lab.stop(); }); const q = await p.evaluate(() => __lab.pos(1)); await p.mouse.click(q.x, q.y); await p.waitForFunction(() => __lab.slowmo > 0 && __lab.flash.t > .3, null, { polling: 16, timeout: 9000 }); await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' }); return { x: 240, y: 200, width: 800, height: 450 }; },
  'piano-roll': async (p) => { await p.click('#b-play'); await p.waitForTimeout(5200); await p.addStyleTag({ content: '.top, .bar { visibility: hidden !important; }' }); return { x: 300, y: 150, width: 912, height: 513 }; },
  'pitch-trainer': async (p) => { await p.click('#b-hear'); for (let i = 0; i < 10; i++) { await p.waitForFunction(() => __lab.state === 'ask'); await p.evaluate(() => __lab.answer(__lab.q.id)); } await p.waitForTimeout(6600); },
  'pool-physics': async (p) => { await p.evaluate(() => { __lab.setup(-2); }); await p.waitForTimeout(1300); await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' }); await p.evaluate(() => __lab.shoot(1)); await p.waitForFunction(() => __lab.slow < .5, null, { polling: 16, timeout: 9000 }); await p.waitForTimeout(420); return { x: 400, y: 88, width: 800, height: 450 }; },
  'ragdoll-play': async (p) => { await p.click('#b-loop'); await p.waitForFunction(() => __lab.troupe > .97 && __lab.dance.t > 1.2 && __lab.dance.t < 1.35, null, { polling: 16, timeout: 16000 }); await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' }); return { x: 190, y: 88, width: 900, height: 506 }; },
  'spirograph': async (p) => { await p.evaluate(() => __lab.begin(1, 4, .93)); await p.waitForFunction(() => __lab.s.fin > 1.5); await p.waitForTimeout(200); return { x: 30, y: 135, width: 800, height: 450 }; },
  'spring-mesh': async (p) => { await p.click('#b-bite'); await p.waitForTimeout(1300); await p.click('#b-bite'); await p.waitForTimeout(520); await p.addStyleTag({ content: '.side, .foot, .top { visibility: hidden !important; }' }); return { x: 160, y: 40, width: 960, height: 540 }; },
  'theremin-lab': async (p) => { await p.locator('#songs button').nth(0).click(); await p.mouse.move(420, 260); await p.mouse.down(); for (let i = 0; i < 700; i++) { await p.mouse.move(560 + Math.sin(i / 22) * 260, 250 + Math.cos(i / 13) * 30); await p.waitForTimeout(16); if (i % 20 === 0 && await p.evaluate(() => __lab.opened)) break; } for (let i = 0; i < 120; i++) { await p.mouse.move(330 + i * 1.2 + Math.sin(i / 9) * 70, 250 + Math.cos(i / 9) * 26); await p.waitForTimeout(16); } await p.addStyleTag({ content: '.top, .bar { visibility: hidden !important; }' }); return { x: 100, y: 96, width: 1050, height: 591 }; },
  'tornado-sim': async (p) => { await p.addStyleTag({ content: '.pad, #b-mute { visibility: hidden !important; }' }); const q = await p.evaluate(() => __lab.scr(38, 0, -24)); await p.mouse.click(q[0] - 10, q[1]); await p.waitForFunction(() => __lab.state.fell, null, { timeout: 15000 }); await p.waitForTimeout(250); },
  'volcano-sim': async (p) => { await p.evaluate(() => { __lab.skip(18); __lab.set({ si: 62, gas: 3.4 }); }); await p.waitForTimeout(400); const b = await p.locator('#b-push').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.waitForTimeout(3300); await p.mouse.up(); await p.addStyleTag({ content: '.mix, .plates, #b-mute { visibility: hidden !important; }' }); await p.waitForTimeout(900); },
  'voronoi-art': async (p) => { await p.evaluate(() => { __lab.S.to = null; __lab.S.hold = true; __lab.S.hour = 10.2; __lab.pour(); }); await p.waitForFunction(() => __lab.S.pour > 1.5); await p.addStyleTag({ content: '.foot, .tools, .designs, header { visibility: hidden !important; }' }); await p.waitForTimeout(60); },
  'wave-lab': async (p) => { const b = await p.locator('#scope').boundingBox(), f = (u) => (u < 0.25 ? u * 3.4 : u < 0.4 ? 0.85 - (u - 0.25) * 9 : u < 0.7 ? -0.5 + Math.sin((u - 0.4) * 20) * 0.35 : -0.5 + (u - 0.7) * 2), P = (u) => [b.x + b.width * (0.5 + u * 0.46), b.y + b.height * (0.53 - f(u) * 0.27)]; await p.mouse.move(...P(0)); await p.mouse.down(); for (let i = 1; i <= 50; i++) await p.mouse.move(...P(i / 50)); await p.mouse.up(); await p.waitForTimeout(2750); },
  'zen-garden': async (p) => { await p.evaluate(() => { __lab.water.t = 99; __lab.flood(760, 330, 30); [[560, 470, -.7], [900, 215, 2.6], [905, 505, 3.6]].forEach(([x, y, a], i) => Object.assign(__lab.koi[i], { x, y, a })); }); await p.waitForFunction(() => __lab.water.r > 800); await p.addStyleTag({ content: '.tag, .cor { visibility: hidden !important; }' }); await p.waitForTimeout(80); return { x: 300, y: 90, width: 880, height: 495 }; },
  '2048-neon': async (p) => { await p.evaluate(() => __lab.set([2, 4, 8, 16, 256, 128, 64, 32, 512, 1024, 4, 2, 0, 2, 0, 0], 14320)); await p.waitForTimeout(900); return { x: 60, y: 0, width: 1180, height: 664 }; },
  'laser-mirrors': async (p) => { await p.evaluate(() => __lab.begin(18)); await p.waitForTimeout(400); for (let i = 0; i < 9 && !(await p.evaluate(() => __lab.won)); i++) { await p.click('#b-hint'); await p.waitForTimeout(350); } await p.waitForTimeout(1500); },
  'logic-gates': async (p) => { const ev = (f, a) => p.evaluate(f, a), drag = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 4 }); await p.mouse.up(); }, port = (id, k, i) => ev(([id, k, i]) => { const q = __lab.ports(__lab.S.nodes.find((n) => n.id === id)).find((q) => q.k === k && (k === 'out' || q.i === i)); return [q.x, q.y]; }, [id, k, i]), put = async (t, u, v) => { const r = await p.locator('.part', { hasText: new RegExp(`^${t}(?![A-Z])`) }).boundingBox(), b = await ev(() => __lab.B); await drag([r.x + r.width / 2, r.y + r.height / 2], [b.x + b.w * u, b.y + b.h * v]); return ev(() => __lab.S.nodes.at(-1).id); }; await p.selectOption('#lv', '10'); const x = await put('XOR', 0.34, 0.32), y = await put('XOR', 0.62, 0.24), a = await put('AND', 0.34, 0.78), b = await put('AND', 0.54, 0.54), o = await put('OR', 0.72, 0.78); for (const [s, d, i] of [[1, x, 0], [2, x, 1], [x, y, 0], [3, y, 1], [1, a, 0], [2, a, 1], [x, b, 0], [3, b, 1], [b, o, 0], [a, o, 1], [y, 4, 0]]) await drag(await port(s, 'out'), await port(d, 'in', i)); for (const k of ['1', '2', '3']) await p.keyboard.press(k); await p.waitForTimeout(900); },
  'mars-terraform': async (p) => { await p.locator('#r-air').fill('60'); await p.locator('#r-heat').fill('45'); await p.waitForTimeout(6500); return { x: 0, y: 250, width: 830, height: 467 }; },
  'quake-waves': async (p) => { const m = await p.locator('#map').boundingBox(), q = await p.evaluate(() => { __lab.Q.rec = __lab.Q.dur; return [__lab.X(__lab.Q.e[0]), __lab.Y(__lab.Q.e[1])]; }); await p.mouse.click(m.x + q[0], m.y + q[1]); await p.waitForFunction(() => __lab.cur && __lab.cur.n === 3); await p.waitForTimeout(250); },
  'pathfinder': async (p) => { await p.waitForFunction(() => __lab.s.done, null, { timeout: 14000 }); await p.waitForTimeout(300); return { x: 16, y: 70, width: 1000, height: 562 }; },
  'solar-system': async (p) => { await p.waitForFunction(() => window.__lab && !__lab.opening && !__lab.flying, null, { timeout: 20000 }); await p.waitForTimeout(1500); },
  'moon-phase': async (p) => { await p.waitForTimeout(4000); return { x: 350, y: 0, width: 930, height: 523 }; }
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
