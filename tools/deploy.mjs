// 실제 사이트(https://lab.jsbean.art)에 올리는 스크립트. Cloudflare Pages 프로젝트 jsbean-lab을 쓴다.
//
//   node tools/deploy.mjs          GitHub의 main을 올리고, 올라간 파일을 원본과 비교한다
//   node tools/deploy.mjs --dry    올리지 않고 무엇을 올릴지만 보여 준다
//
// 작업 폴더가 아니라 push된 main만 올리므로, 저장하지 않은 작업이나 다른 브랜치는 섞이지 않는다.
// .vercelignore에 적힌 파일은 올리지 않는다. sitemap.xml은 올릴 때마다 새로 만든다.
// 로그인이 풀렸으면: npx wrangler@4 login --scopes account:read user:read pages:write
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIVE_URL, buildSitemap } from './sitemap.mjs';

const PROJECT = 'jsbean-lab';
const CHECK_URL = 'https://jsbean-lab.pages.dev';
const REF = 'origin/main';
const dry = process.argv.includes('--dry');
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const git = (...args) => execFileSync('git', args, { cwd: repo, maxBuffer: 1 << 28 });
const fail = (msg) => { throw new Error(msg); };

const work = mkdtempSync(join(tmpdir(), 'wonder-lab-deploy-'));
try {
  await main();
} catch (err) {
  console.error(`\n실패: ${err.message}`);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}

async function main() {
  git('fetch', '--quiet', 'origin', 'main');
  const commit = git('rev-parse', REF).toString().trim();
  const subject = git('log', '-1', '--format=%s', REF).toString().trim();

  const all = git('ls-tree', '-r', '-z', '--name-only', REF).toString().split('\0').filter(Boolean);
  const ignored = git('show', `${REF}:.vercelignore`).toString().split(/\r?\n/)
    .map((line) => line.trim().replace(/\/$/, '')).filter((line) => line && !line.startsWith('#'));
  const files = all.filter((f) => !f.split('/').some((part) => part.startsWith('.'))
    && !ignored.some((rule) => f === rule || f.startsWith(`${rule}/`)));

  for (const need of ['index.html', '404.html']) {
    if (!files.includes(need)) fail(`${need}이 main에 없어요.`);
  }
  const sitemap = buildSitemap(commit, files);
  console.log(`${commit.slice(0, 7)} ${subject}\n올릴 파일 ${files.length}개 (제외 ${all.length - files.length}개), 사이트맵 주소 ${sitemap.count}개`);
  if (dry) return;

  const site = join(work, 'site');
  for (const f of files) {
    const to = join(site, f);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, git('cat-file', 'blob', `${commit}:${f}`));
  }

  writeFileSync(join(site, 'sitemap.xml'), sitemap.xml);

  // 홈 폴더에서 실행하면 wrangler가 ~/.wrangler를 만들어 로그인 정보를 못 찾게 되므로 임시 폴더에서 실행한다.
  // 커밋 제목은 셸을 거치므로 넣지 않고 해시만 넘긴다.
  const run = spawnSync(`npx --yes wrangler@4 pages deploy "${site}" --project-name ${PROJECT} --branch main --commit-hash ${commit} --commit-message "main ${commit.slice(0, 7)}"`, {
    cwd: work, shell: true, stdio: 'inherit', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
  });
  if (run.status !== 0) fail('Cloudflare에 올리지 못했어요. 위의 오류를 확인해 주세요.');

  await verify(site);
}

async function verify(site) {
  const files = readdirSync(site, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
    .map((d) => relative(site, join(d.parentPath, d.name)).split(sep).join('/'))
    .filter((f) => f !== '404.html' && f !== '_headers');
  const bad = [];
  const queue = [...files];
  const check = async (f) => {
    const want = readFileSync(join(site, f));
    let why = '';
    for (let i = 0; i < 6; i++) {
      try {
        const res = await fetch(`${CHECK_URL}/${f.replace(/(^|\/)index\.html$/, '$1')}`, { signal: AbortSignal.timeout(10000) });
        if (res.status === 200 && Buffer.from(await res.arrayBuffer()).equals(want)) return;
        why = res.status === 200 ? '내용이 다름' : `응답 ${res.status}`;
      } catch (err) { why = err.message; }
      await new Promise((r) => setTimeout(r, 1500));
    }
    bad.push(`${f}: ${why}`);
  };
  await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await check(queue.pop()); }));

  const status = async (url) => (await fetch(url, { signal: AbortSignal.timeout(10000) })).status;
  const missing = await status(`${CHECK_URL}/no-such-page`);
  if (missing !== 404) bad.push(`없는 주소의 응답이 404가 아니라 ${missing}`);
  const live = await status(`${LIVE_URL}/`);
  if (live !== 200) bad.push(`${LIVE_URL} 응답 ${live}`);
  // Cloudflare 설정이 _headers의 캐시 규칙을 덮어쓰면 배포 직후 옛 코드가 섞인다
  for (const f of ['lib/kit.js', 'styles.css']) {
    // 새 배포가 실제 주소에 퍼지는 데 몇 초 걸려, 30초까지 다시 본다
    let res, same = false;
    for (let i = 0; i < 10 && !same; i++) { if (i) await new Promise((k) => setTimeout(k, 3000)); res = await fetch(`${LIVE_URL}/${f}`, { signal: AbortSignal.timeout(10000) }); same = Buffer.from(await res.arrayBuffer()).equals(readFileSync(join(site, f))); }
    const cc = res.headers.get('cache-control') || '';
    if (!cc.includes('no-cache')) bad.push(`${f}: 캐시 규칙이 안 들어요 (${cc})`);
    if (!same) bad.push(`${f}: 실제 주소가 아직 옛 파일을 줘요`);
  }

  if (bad.length) fail(`올렸지만 확인에서 ${bad.length}건이 달라요.\n  ${bad.slice(0, 10).join('\n  ')}`);
  console.log(`확인 완료: 파일 ${files.length}개가 원본과 같고 ${LIVE_URL} 이 열려요.`);
}
