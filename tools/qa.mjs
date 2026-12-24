// 작품 자동 점검: node qa.mjs [slug ...]   (인자가 없으면 전체)
//
// 작품마다 PC(1280×800)와 휴대폰(390×844, 2배율) 화면을 열어
//  - 콘솔 오류·깨진 요청, 가로 넘침, 작은 버튼, 공통 이동 버튼에 가려진 조작부를 찾고
//  - tools/qa/<slug>.mjs 가 있으면 play({ page, check, mobile }) 를 실행해 실제 플레이를 확인하고
//  - tools/shots/<slug>-<화면>.png 를 남긴다.
import { createServer } from 'node:http';
import { readFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..'), SHOTS = process.env.QA_SHOTS || join(HERE, 'shots');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (/[\\/]$/.test(p)) p = join(p, 'index.html');
  try {
    const body = await readFile(join(ROOT, p));
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
await mkdir(SHOTS, { recursive: true });

let slugs = process.argv.slice(2);
if (!slugs.length) slugs = (await readdir(ROOT, { withFileTypes: true })).filter((d) => d.isDirectory() && existsSync(join(ROOT, d.name, 'index.html'))).map((d) => d.name);

const open = () => chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
let browser = await open();
const VIEWS = { pc: { viewport: { width: 1280, height: 800 } }, mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };

async function run(slug, name) {
  const bad = []; let sound;
  const ctx = await browser.newContext({ ...VIEWS[name], locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  // 폰의 첫 안내와 접어 둔 조작은 이미 본 사람처럼 연 상태로 시작한다 (안내·접힘 자체는 tools/phone-check.mjs가 본다)
  if (name === 'mobile') await ctx.addInitScript((s) => { try { if (!localStorage.getItem('wonderlab:v1')) localStorage.setItem('wonderlab:v1', JSON.stringify({ [s]: { visits: 1, panel: 1 } })); } catch { /* 저장이 막힌 화면 */ } }, slug);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => bad.push(`오류: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') bad.push(`콘솔: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) bad.push(`${r.status()} ${r.url()}`); });
  const check = (ok, msg) => { if (!ok) bad.push(`확인 실패: ${msg}`); };
  await page.addInitScript(() => { // 스피커로 나가는 소리의 크기를 잰다 (0dB이 한계)
    const go = AudioNode.prototype.connect, z = (window.__snd = { max: 0, sum: 0, on: 0, all: 0 });
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext) && !this.__tap) {
        const a = (this.__tap = this.context.createAnalyser()), d = new Float32Array(a.fftSize = 2048); go.call(this, a);
        setInterval(() => { a.getFloatTimeDomainData(d); let e = 0; for (const v of d) e += v * v; e /= 2048; z.all++; z.max = Math.max(z.max, e); if (e > 1e-6) { z.on++; z.sum += e; } }, 50);
      }
      return go.call(this, to, ...rest);
    };
  });
  try {
    await page.goto(`${BASE}/${slug}/`, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    // 폰은 내용이 넘치면 화면 폭을 몰래 늘려 전체를 작게 보여 준다. 그러면 넘침이 0으로 재진다
    const wide = async (when) => { const vw = page.viewportSize()?.width, iw = await page.evaluate(() => innerWidth).catch(() => 0); if (iw && vw && iw > vw + 1) bad.push(`폰 폭이 늘어남 (${when}): ${vw} → ${iw}`); };
    await page.screenshot({ path: join(SHOTS, `${slug}-${name}.png`) });
    await wide('처음');
    bad.push(...await page.evaluate(() => {
      const out = [];
      const over = document.documentElement.scrollWidth - innerWidth;
      if (over > 1) out.push(`가로 넘침 ${over}px`);
      const dock = document.querySelector('.wl-dock')?.getBoundingClientRect();
      const fixedPage = document.documentElement.scrollHeight <= innerHeight + 2;
      for (const el of document.querySelectorAll('button,a[href],input,select,textarea,[role=button]')) {
        if (el.closest('.wl-dock') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        const label = (el.id || el.getAttribute('aria-label') || el.textContent.trim() || el.tagName).slice(0, 24);
        if (/BUTTON/.test(el.tagName) && (r.height < 36 || r.width < 30)) out.push(`작은 버튼 ${label} ${r.width | 0}×${r.height | 0}`);
        if (fixedPage && dock && r.left < dock.right && r.right > dock.left && r.top < dock.bottom && r.bottom > dock.top) out.push(`이동 버튼에 가림: ${label}`);
        if (fixedPage && !el.closest('.k-strip') && (r.bottom > innerHeight + 1 || r.top < -1)) out.push(`화면 밖: ${label}`);
        if (!(el.getAttribute('aria-label') || el.textContent.trim() || el.labels?.length || el.title || el.placeholder)) out.push(`이름 없는 조작부: ${el.outerHTML.slice(0, 70)}`);
      }
      return out.slice(0, 12);
    }));
    const file = join(HERE, 'qa', `${slug}.mjs`);
    if (existsSync(file)) {
      const { play } = await import(pathToFileURL(file));
      await play({ page, check, mobile: name === 'mobile', base: BASE, shot: (tag) => page.screenshot({ path: join(SHOTS, `${slug}-${name}-${tag}.png`) }) });
      await page.screenshot({ path: join(SHOTS, `${slug}-${name}-after.png`) });
      await wide('해 본 뒤');
    }
    const z = await page.evaluate(() => window.__snd).catch(() => null), db = (v) => (v > 0 ? Math.round(100 * Math.log10(v)) / 10 : -99);
    if (z) { sound = { max: db(z.max), avg: db(z.sum / (z.on || 1)), on: Math.round(100 * z.on / (z.all || 1)) }; check(sound.max < -6, `소리가 너무 크다 (가장 클 때 ${sound.max}dB)`); }
    if (name === 'mobile' && page.url().includes(`/${slug}/`)) { // 옆으로 쓸다가 이전 화면으로 튕겨 나가지 않는지 (안드로이드 크롬의 쓸어서 뒤로 가기)
      const cdp = await ctx.newCDPSession(page), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      for (const y of [30, h * .5, h - 40]) { await touch('touchStart', w * .18, y); for (let i = 1; i <= 12; i++) { await touch('touchMove', w * (.18 + i * .055), y); await page.waitForTimeout(12); } await touch('touchEnd'); await page.waitForTimeout(260); }
      check(page.url().includes(`/${slug}/`), '옆으로 쓸면 페이지를 벗어난다');
    }
  } catch (e) { bad.push(`점검 중단: ${e.message.split('\n')[0]}`); }
  // 다른 창과 다투다 그래픽이 조용히 끊기면 엉뚱한 확인 실패로만 보인다. 끊겼는지 물어봐서 적어 두면 아래에서 새 창으로 다시 본다
  if (bad.length) { const lost = await page.evaluate(() => { const gl = (c) => { try { return c.getContext('webgl2') || c.getContext('webgl'); } catch { return null; } }, g = gl(document.createElement('canvas')); return !g || g.isContextLost() || [...document.querySelectorAll('canvas')].some((c) => gl(c)?.isContextLost()); }).catch(() => false); if (lost) bad.push('WebGL이 끊겨 있음'); }
  await ctx.close();
  return { slug, name, bad, sound };
}

const jobs = slugs.flatMap((s) => Object.keys(VIEWS).map((v) => [s, v])), results = [];
await Promise.all(Array.from({ length: Math.min(+process.env.QA_JOBS || 6, jobs.length) }, async () => { for (let j; (j = jobs.shift());) results.push(await run(...j)); }));
// 창 여럿이 그래픽 장치를 다투다 끊긴 것은 작품 잘못이 아닐 수 있다. 새 창에서 하나씩 한 번만 더 해 보고, 그래도 안 되면 실패로 둔다
const cut = results.filter((r) => r.bad.some((b) => /context|Target crashed|Target page, context|WebGL/i.test(b)));
if (cut.length) { await browser.close().catch(() => {}); browser = await open(); for (const r of cut) { const again = await run(r.slug, r.name); Object.assign(r, again, { twice: true }); } }
await browser.close(); server.close();
results.sort((a, b) => a.slug.localeCompare(b.slug));
let fail = 0;
for (const r of results) { if (r.bad.length) { fail++; console.log(`✗ ${r.slug} [${r.name}]\n   ${[...new Set(r.bad)].join('\n   ')}`); } else console.log(`✓ ${r.slug} [${r.name}]${r.twice ? ' (그래픽이 끊겨 다시 함)' : ''}`); }
if (process.env.QA_SOUND) for (const r of results) console.log(`소리 ${r.slug} ${r.name} ${r.sound ? `${r.sound.max} ${r.sound.avg} ${r.sound.on}` : '?'}`);
console.log(`\n${results.length - fail}/${results.length} 통과`);
process.exitCode = fail ? 1 : 0;
