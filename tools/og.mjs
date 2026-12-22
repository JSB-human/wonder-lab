// 공유 미리보기(OG) 이미지 + 메타 태그 생성기
//
//   cd tools && npm install && npm run og                       # 상대 경로로 생성
//   cd tools && npm run og -- https://내도메인.vercel.app        # 절대 주소로 생성 (권장)
//   cd tools && npm run og -- https://내도메인 cloth-sim kalimba # 이 작품들과 hub.png만 (홈 메타는 그대로)
//
// - 홈 화면(index.html) 타일의 제목·설명·그림을 그대로 가져와 1200×630 PNG를 만듭니다 → /og/<slug>.png
// - 각 페이지 <head>의 <!-- wl:meta --> 블록을 다시 씁니다 (여러 번 돌려도 안전).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = (process.argv[2] || process.env.SITE_URL || '').replace(/\/+$/, '');
const ONLY = process.argv.slice(3);
const SITE_NAME = '이상한 실험실';

const FONT_DIRS = ['C:/Windows/Fonts', '/usr/share/fonts', '/Library/Fonts', '/System/Library/Fonts'];
// 가변(VF) 폰트는 resvg에서 굵기가 적용되지 않아 정적 굵기 폰트를 씁니다
const FONT_CANDIDATES = ['malgunbd.ttf', 'malgun.ttf', 'AppleSDGothicNeo.ttc', 'NotoSansCJK-Bold.ttc', 'NotoSansCJK-Regular.ttc'];
const fontFiles = [];
for (const dir of FONT_DIRS) for (const f of FONT_CANDIDATES) if (existsSync(join(dir, f))) fontFiles.push(join(dir, f));
if (!fontFiles.length) throw new Error('한글 폰트를 찾지 못했습니다 (Noto Sans KR 또는 맑은 고딕 필요).');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* ---------- read tiles from the hub ---------- */
const hub = readFileSync(join(ROOT, 'index.html'), 'utf8');
// 타일 그림이 실제 화면 사진(thumb/*.jpg)이면 SVG 안에 넣어 같은 방식으로 씁니다
function photo(file) {
  if (!file) return '';
  const b64 = readFileSync(join(ROOT, file)).toString('base64');
  return `<svg viewBox="0 0 320 180"><image width="320" height="180" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${b64}"/></svg>`;
}
const wanted = (slug) => !ONLY.length || ONLY.includes(slug);
const tiles = [];
const tileRe = /<a class="tile" href="\.\/([\w-]+)\/"[^>]*>([\s\S]*?)<\/a>/g;
let m;
while ((m = tileRe.exec(hub))) {
  const body = m[2];
  const pick = (re) => (body.match(re) || [, ''])[1].trim();
  tiles.push({
    slug: m[1],
    art: pick(/(<svg viewBox="0 0 320 180">[\s\S]*?<\/svg>)/) || photo(pick(/<img src="\.\/(thumb\/[\w-]+\.jpg)"/)),
    tag: unesc(pick(/<span class="tile__tag">([\s\S]*?)<\/span>/)),
    title: unesc(pick(/<h2 class="tile__title">([\s\S]*?)<\/h2>/)),
    desc: unesc(pick(/<p class="tile__desc">([\s\S]*?)<\/p>/))
  });
}
if (!tiles.length) throw new Error('index.html에서 타일을 찾지 못했습니다.');

/* ---------- text wrapping (rough Korean width estimate) ---------- */
function wrap(text, maxUnits, maxLines) {
  const width = (ch) => (/[\u3131-\uD79D\u4e00-\u9fff]/.test(ch) ? 1 : 0.56);
  const words = text.split(/(\s+)/);
  const lines = [];
  let cur = '';
  let curW = 0;
  for (const w of words) {
    const ww = [...w].reduce((a, c) => a + width(c), 0);
    if (curW + ww > maxUnits && cur.trim()) {
      lines.push(cur.trim());
      cur = w.trimStart();
      curW = [...cur].reduce((a, c) => a + width(c), 0);
    } else {
      cur += w;
      curW += ww;
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s,.·]*$/, '') + '…';
  }
  return lines;
}

/* ---------- SVG templates ---------- */
const FONT = `font-family="Malgun Gothic, Apple SD Gothic Neo, Noto Sans CJK KR, sans-serif"`;

function brandRow(x, y) {
  return `<circle cx="${x + 9}" cy="${y - 9}" r="9" fill="#ff5a36"/>
  <text x="${x + 30}" y="${y}" ${FONT} font-size="28" font-weight="800" fill="#f4f6fb">${SITE_NAME}</text>`;
}

function experimentCard(t, index, total) {
  const titleLines = wrap(t.title, 8.2, 2);
  const descLines = wrap(t.desc, 20, titleLines.length > 1 ? 2 : 3);
  const titleY = 236;
  const titleSize = titleLines.length > 1 ? 58 : 64;
  const descY = titleY + titleLines.length * (titleSize + 10) + 26;
  // Tile art re-used, scaled into a rounded window on the right
  const art = t.art.replace('<svg viewBox="0 0 320 180">', '<svg x="640" y="150" width="512" height="288" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0b0e14"/>
  <defs><clipPath id="win"><rect x="640" y="150" width="512" height="288" rx="22"/></clipPath></defs>
  ${brandRow(64, 96)}
  <text x="1136" y="96" text-anchor="end" font-family="IBM Plex Mono, Consolas, monospace" font-size="24" font-weight="700" fill="#ff5a36">${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</text>
  <rect x="64" y="${titleY - 82}" rx="8" width="${Math.min(540, 32 + [...t.tag].reduce((a, c) => a + (/[\u3131-\uD79D]/.test(c) ? 20 : 11), 0))}" height="38" fill="#1b2232"/>
  <text x="80" y="${titleY - 56}" ${FONT} font-size="20" font-weight="600" fill="#96a4bf">${esc(t.tag)}</text>
  ${titleLines.map((l, i) => `<text x="64" y="${titleY + i * (titleSize + 10) + titleSize - 40}" ${FONT} font-size="${titleSize}" font-weight="900" fill="#f4f6fb" letter-spacing="-1.5">${esc(l)}</text>`).join('\n  ')}
  ${descLines.map((l, i) => `<text x="64" y="${descY + i * 38 + 20}" ${FONT} font-size="25" font-weight="500" fill="#96a4bf">${esc(l)}</text>`).join('\n  ')}
  <g clip-path="url(#win)">${art}</g>
  <rect x="640" y="150" width="512" height="288" rx="22" fill="none" stroke="#242d40" stroke-width="2"/>
  <rect x="64" y="540" width="1072" height="2" fill="#242d40"/>
  <text x="64" y="584" ${FONT} font-size="22" font-weight="600" fill="#f4f6fb">로그인 없이 바로 만지고 노는 웹 실험</text>
  <text x="1136" y="584" text-anchor="end" ${FONT} font-size="22" font-weight="800" fill="#ff5a36">지금 해 보기 →</text>
</svg>`;
}

function hubCard() {
  const cols = 4;
  const w = 248;
  const h = 140;
  const gap = 18;
  const x0 = 1200 - 64 - cols * w - (cols - 1) * gap;
  const pick8 = ['black-hole', 'raycast-3d', 'neon-sign', 'coral-reef', 'tetris-neon', 'dino-jump', 'volcano-sim', 'piano-roll'];
  const thumbs = pick8.map((s) => tiles.find((t) => t.slug === s)).map((t, i) => {
    const x = x0 + (i % cols) * (w + gap);
    const y = 300 + Math.floor(i / cols) * (h + gap);
    const art = t.art.replace('<svg viewBox="0 0 320 180">', `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">`);
    return `<clipPath id="c${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/></clipPath><g clip-path="url(#c${i})">${art}</g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="none" stroke="#242d40" stroke-width="2"/>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0b0e14"/>
  ${brandRow(64, 96)}
  <text x="64" y="186" ${FONT} font-size="64" font-weight="900" fill="#f4f6fb" letter-spacing="-1.5">심심할 때 열어보는 ${tiles.length}가지 웹 실험</text>
  <text x="64" y="240" ${FONT} font-size="26" font-weight="500" fill="#96a4bf">블랙홀, 밤의 한옥, 네온 간판, 산호초, 게임까지. 로그인 없이 바로.</text>
  ${thumbs}
</svg>`;
}

/* ---------- render ---------- */
mkdirSync(join(ROOT, 'og'), { recursive: true });
function render(svg, file) {
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Malgun Gothic' }
  }).render().asPng();
  writeFileSync(join(ROOT, 'og', file), png);
}
render(hubCard(), 'hub.png');
tiles.forEach((t, i) => wanted(t.slug) && render(experimentCard(t, i, tiles.length), `${t.slug}.png`));

/* ---------- meta injection ---------- */
const abs = (path) => (SITE ? `${SITE}/${path}` : null);
function metaBlock({ title, desc, image, path, depth }) {
  const rel = depth ? '../' : './';
  const img = abs(image) || `${rel}${image}`;
  const lines = [
    '<!-- wl:meta (tools/og.mjs가 생성) -->',
    `<link rel="icon" href="${rel}favicon.svg" type="image/svg+xml">`,
    `<meta name="theme-color" content="${depth ? '#0b0e14' : '#f4f1ea'}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="ko_KR">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:image" content="${img}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    SITE ? `<meta property="og:url" content="${abs(path)}">` : null,
    SITE ? `<link rel="canonical" href="${abs(path)}">` : null,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
    `<meta name="twitter:image" content="${img}">`,
    '<!-- /wl:meta -->'
  ].filter(Boolean);
  return lines.map((l) => `  ${l}`).join('\n');
}

function inject(file, info) {
  let html = readFileSync(file, 'utf8');
  html = html.replace(/\n?[ \t]*<!-- wl:meta[\s\S]*?<!-- \/wl:meta -->/, '');
  // Pages without a description get the hub tile text
  if (!/<meta name="description"/.test(html)) {
    html = html.replace(/(<title>[\s\S]*?<\/title>)/, `$1\n  <meta name="description" content="${esc(info.desc)}">`);
  } else {
    info.desc = unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]);
  }
  const title = unesc(html.match(/<title>([\s\S]*?)<\/title>/)[1]).trim();
  html = html.replace(/(<meta name="description"[^>]*>)/, `$1\n${metaBlock({ ...info, title })}`);
  writeFileSync(file, html);
}

if (!ONLY.length) inject(join(ROOT, 'index.html'), { desc: '', image: 'og/hub.png', path: '', depth: 0 });
for (const t of tiles.filter((x) => wanted(x.slug))) {
  const file = join(ROOT, t.slug, 'index.html');
  if (existsSync(file)) inject(file, { desc: t.desc, image: `og/${t.slug}.png`, path: `${t.slug}/`, depth: 1 });
}

console.log(`OG 이미지 ${(ONLY.length || tiles.length) + 1}장 생성, 메타 태그 ${ONLY.length || tiles.length + 1}개 페이지 갱신${SITE ? ` (기준 주소 ${SITE})` : ' (상대 경로 — 배포 주소를 인자로 주면 절대 주소로 바뀝니다)'}`);
