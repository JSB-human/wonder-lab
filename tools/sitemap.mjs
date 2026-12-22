// 사이트맵 만들기. deploy.mjs가 배포할 때마다 불러 쓰므로 실험을 추가해도 따로 할 일이 없다.
//
//   node tools/sitemap.mjs [커밋이나 브랜치]    결과를 화면에 출력 (기본: HEAD)
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LIVE_URL = 'https://lab.jsbean.art';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd: repo, maxBuffer: 1 << 28 }).toString();

/** files: 배포할 파일 경로 목록. 첫 화면과 `<이름>/index.html`만 싣고, noindex 페이지는 뺀다. */
export function buildSitemap(ref, files) {
  const pages = files.filter((f) => /^([a-z0-9-]+\/)?index\.html$/.test(f)).sort((a, b) =>
    (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a < b ? -1 : 1));
  const urls = pages
    .filter((f) => !/<meta[^>]+name="robots"[^>]+noindex/i.test(git('cat-file', 'blob', `${ref}:${f}`)))
    .map((f) => {
      const dir = f.slice(0, -'index.html'.length);
      const day = git('log', '-1', '--format=%cs', ref, '--', dir || f).trim();
      return `  <url><loc>${LIVE_URL}/${dir}</loc><lastmod>${day}</lastmod></url>`;
    });
  return {
    count: urls.length,
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ref = process.argv[2] || 'HEAD';
  process.stdout.write(buildSitemap(ref, git('ls-tree', '-r', '-z', '--name-only', ref).split('\0')).xml);
}
