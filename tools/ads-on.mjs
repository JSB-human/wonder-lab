// 광고 켜기: 광고 단위 번호를 넣고, 개인정보 안내 문장과 시행일을 함께 바꾼다.
//
//   node tools/ads-on.mjs 1234567890     켜기 (애드센스 디스플레이 광고 단위의 data-ad-slot 숫자)
//
// 켜기 전에 애드센스 '사이트'에서 jsbean.art가 '준비됨'인지, 유럽 규정 동의 메시지를 게시했는지 확인한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), slot = process.argv[2] || '';
if (!/^\d{8,12}$/.test(slot)) { console.error('광고 단위 번호(숫자 8~12자리)를 함께 적어 주세요. 예: node tools/ads-on.mjs 1234567890'); process.exit(1); }
const d = new Date(), day = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
const jobs = [
  ['ads.js', [[/enabled: false/, 'enabled: true'], [/hub: ''/, `hub: '${slot}'`]]],
  ['privacy/index.html', [
    [/아직 광고를 싣지 않습니다\. 광고를 시작하면 아래 '광고' 내용이 적용됩니다\./, "첫 화면(실험 목록)에만 광고를 싣습니다. 실험 화면에는 없습니다. 자세한 내용은 아래 '광고'에 있습니다."],
    [/광고를 시작하면 Google 애드센스를 사용하며, 다음 내용이 적용됩니다\./, '첫 화면의 광고는 Google 애드센스를 사용합니다.'],
    [/시행일: \d+년 \d+월 \d+일/, `시행일: ${day}`],
  ]],
];
// 하나라도 못 찾으면 아무 파일도 고치지 않는다
const out = jobs.map(([file, edits]) => {
  let text = readFileSync(join(root, file), 'utf8');
  for (const [from, to] of edits) { if (!from.test(text)) { console.error(`${file}에서 바꿀 곳을 찾지 못했어요: ${from}`); process.exit(1); } text = text.replace(from, () => to); }
  return [file, text];
});
for (const [file, text] of out) writeFileSync(join(root, file), text);
console.log(`광고를 켰어요. 단위 번호 ${slot}, 시행일 ${day}. 커밋하고 배포하면 실제 사이트에 나옵니다.`);
