// 42자릿수에 걸친 크기 32가지. log = log10(크기, m), ext = 그림이 차지하는 폭(반지름 대비), at = 제대로 보이는 배율(없으면 log)
export const OBJECTS = [
  { log: -14.77, era: '양자 세계', name: '양성자', size: '약 1.7 fm (10⁻¹⁵ m)', kind: 'proton', ext: 1.2, fact: '원자핵을 이루는 입자. 원자를 축구장만큼 키워도 양성자는 한가운데 놓인 개미 한 마리 크기입니다.' },
  { log: -10.0, era: '원자 세계', name: '수소 원자', size: '약 0.1 nm', kind: 'atom', ext: 1.6, fact: '우주에서 가장 흔한 원소. 부피의 99.9999999999%가 텅 빈 공간입니다.' },
  { log: -8.7, era: '분자 세계', name: 'DNA 이중나선 폭', size: '약 2 nm', kind: 'dna', ext: 0.7, fact: '세포 하나에 든 DNA를 한 줄로 펴면 약 2m. 이 가느다란 실에 생명의 설계도가 적혀 있습니다.' },
  { log: -7.0, era: '미시 세계', name: '코로나바이러스', size: '약 100 nm', kind: 'virus', fact: '광학 현미경으로는 보이지 않습니다. 빛의 파장(400~700nm)보다 작기 때문입니다.' },
  { log: -5.1, era: '세포 세계', name: '적혈구', size: '약 8 µm', kind: 'rbc', fact: '몸속에 약 25조 개. 골수에서 1초에 약 200만 개씩 새로 만들어집니다.' },
  { log: -4.0, era: '미시 세계', name: '머리카락 굵기', size: '약 0.1 mm', kind: 'hair', ext: 0.8, fact: '맨눈으로 겨우 구분할 수 있는 굵기. 적혈구 열 개쯤을 나란히 놓은 폭입니다.' },
  { log: -2.22, era: '일상 세계', name: '쌀알 한 톨', size: '약 6 mm', kind: 'rice', fact: '밥 한 공기(약 210g)에는 쌀알이 대략 7,000~9,000톨 들어 있습니다.' },
  { log: -2.0, era: '일상 세계', name: '무당벌레', size: '약 1 cm', kind: 'bug', fact: '손가락 끝마디에 쏙 올라가는 크기. 진딧물을 하루 수십 마리씩 먹어 치웁니다.' },
  { log: -1.13, era: '일상 세계', name: '야구공', size: '지름 7.4 cm', kind: 'ball', fact: '시속 150km 직구가 홈플레이트까지 가는 데 걸리는 시간은 약 0.4초입니다.' },
  { log: 0.23, era: '일상 세계', name: '사람', size: '1.7 m', kind: 'human', ext: 0.8, fact: '여기가 기준점입니다. 아래로 당기면 원자 속으로, 위로 밀면 우주 끝까지 갑니다.' },
  { log: 1.48, era: '지구 생물', name: '대왕고래', size: '약 30 m', kind: 'whale', fact: '지구 역사상 가장 큰 동물. 심장 하나가 소형차만 합니다.' },
  { log: 2.02, era: '건축·공간', name: '축구장', size: '105 m', kind: 'field', fact: '국제 규격 경기장의 길이. 대왕고래 세 마리 반이 일렬로 들어갑니다.' },
  { log: 2.74, era: '초고층', name: '롯데월드타워', size: '555 m', kind: 'tower', ext: 0.4, fact: '123층, 대한민국에서 가장 높은 건물. 엘리베이터로 전망대까지 약 1분입니다.' },
  { log: 3.95, era: '지형', name: '에베레스트 산', size: '해발 8,849 m', kind: 'mountain', ext: 1.7, fact: '지구에서 가장 높은 산. 정상의 공기는 해수면의 3분의 1밖에 되지 않습니다.' },
  { log: 5.51, era: '국가 스케일', name: '서울–부산 직선거리', size: '약 325 km', kind: 'korea', ext: 1.5, fact: 'KTX로 약 2시간 반. 빛은 이 거리를 0.001초 만에 지나갑니다.' },
  { log: 6.54, era: '천체', name: '달', size: '지름 3,474 km', kind: 'moon', fact: '지구 지름의 약 4분의 1. 인류가 직접 발을 디딘 유일한 다른 천체입니다.' },
  { log: 7.11, era: '행성', name: '지구', size: '지름 12,742 km', kind: 'earth', ext: 1.2, fact: '80억 명이 사는 행성. 빛은 지구 지름을 0.04초 만에 통과합니다.' },
  { log: 8.16, era: '행성', name: '목성', size: '지름 142,984 km', kind: 'jupiter', fact: '태양계 최대 행성. 지구가 1,300개 넘게 들어갑니다.' },
  { log: 9.14, era: '항성', name: '태양', size: '지름 139만 km', kind: 'sun', ext: 1.5, fact: '태양계 전체 질량의 99.86%. 지구 109개를 나란히 세워야 지름이 됩니다.' },
  { log: 10.38, era: '극한 천체', name: '궁수자리 A* 블랙홀', size: '사건의 지평선 약 2,400만 km', kind: 'blackhole', ext: 4.6, at: 10.95, fact: '우리 은하 중심의 초대질량 블랙홀. 질량은 태양의 약 400만 배입니다.' },
  { log: 11.48, era: '태양계', name: '지구 공전 궤도', size: '지름 약 3억 km (2 AU)', kind: 'orbit_earth', ext: 1.7, fact: '지구는 이 궤도를 초속 약 30km로 1년에 한 바퀴 돕니다.' },
  { log: 12.95, era: '태양계', name: '해왕성 공전 궤도', size: '지름 약 90억 km (60 AU)', kind: 'orbit_neptune', fact: '태양빛이 해왕성까지 가는 데 약 4시간 걸립니다.' },
  { log: 13.4, era: '인류의 흔적', name: '보이저 1호까지 거리', size: '약 250억 km (167 AU)', kind: 'probe', ext: 1.05, fact: '1977년에 떠난, 사람이 만든 가장 먼 물체. 지금 보낸 전파가 닿는 데 하루 가까이 걸립니다.' },
  { log: 15.98, era: '성간 공간', name: '1광년', size: '약 9.46조 km', kind: 'lightyear', fact: '빛이 1년 동안 쉬지 않고 날아가는 거리입니다.' },
  { log: 16.6, era: '성간 공간', name: '가장 가까운 별까지', size: '4.24 광년 (프록시마 센타우리)', kind: 'span', ext: 1.05, fact: '태양 다음으로 가까운 별. 보이저 1호의 속도로 가면 7만 년 넘게 걸립니다.' },
  { log: 17.36, era: '성운', name: '오리온 대성운', size: '약 24 광년', kind: 'nebula', ext: 1.3, fact: '별이 태어나는 가스 구름. 겨울밤 오리온자리 칼 부분에 맨눈으로도 희미하게 보입니다.' },
  { log: 18.15, era: '성단', name: '오메가 센타우리 구상성단', size: '약 150 광년', kind: 'globular', fact: '수백만 개의 늙은 별이 공처럼 뭉친 성단. 우리 은하에서 가장 큰 구상성단입니다.' },
  { log: 20.98, era: '은하', name: '우리 은하', size: '약 10만 광년', kind: 'galaxy', fact: '1,000억~4,000억 개의 별이 도는 막대나선은하. 태양은 중심에서 약 2만 6천 광년 떨어져 있습니다.' },
  { log: 21.32, era: '은하', name: '안드로메다 은하', size: '약 22만 광년', kind: 'andromeda', fact: '맨눈으로 보이는 가장 먼 천체. 수십억 년 뒤 우리 은하와 충돌할 가능성이 있습니다.' },
  { log: 22.98, era: '은하군', name: '국부은하군', size: '약 1,000만 광년', kind: 'localgroup', fact: '우리 은하와 안드로메다를 포함해 80개 이상의 은하가 중력으로 묶인 동네입니다.' },
  { log: 24.02, era: '초은하단', name: '처녀자리 초은하단', size: '약 1.1억 광년', kind: 'cluster', fact: '은하군과 은하단 100여 개가 모인 거대 구조. 국부은하군은 그 변두리에 있습니다.' },
  { log: 26.94, era: '우주 끝', name: '관측 가능한 우주', size: '지름 약 930억 광년', kind: 'universe', fact: '빅뱅 이후 빛이 우리에게 닿을 수 있는 경계. 그 안에 수천억 개의 은하가 있습니다.' }
];
export const MIN_EXP = -15, MAX_EXP = 27.2;
const LY = 9.4607e15;
export function fmtLength(m) {
  const n = (v) => (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v >= 10 ? v.toFixed(0) : String(Math.round(v * 10) / 10));
  if (m >= 1e8 * LY) return `${n(m / (1e8 * LY))}억 광년`;
  if (m >= 1e4 * LY) return `${n(m / (1e4 * LY))}만 광년`;
  if (m >= 0.5 * LY) return `${n(m / LY)}광년`;
  if (m >= 1.496e11 * 5) return `${n(m / 1.496e11)} AU`;
  if (m >= 1e11) return `${n(m / 1e11)}억 km`;
  if (m >= 1e7) return `${n(m / 1e7)}만 km`;
  if (m >= 1e3) return `${n(m / 1e3)} km`;
  if (m >= 1) return `${n(m)} m`;
  if (m >= 1e-2) return `${n(m * 100)} cm`;
  if (m >= 1e-3) return `${n(m * 1e3)} mm`;
  if (m >= 1e-6) return `${n(m * 1e6)} µm`;
  if (m >= 1e-9) return `${n(m * 1e9)} nm`;
  if (m >= 1e-12) return `${n(m * 1e12)} pm`;
  return `${n(m * 1e15)} fm`;
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '.': '·' };
export const toSup = (s) => String(s).split('').map((c) => SUP[c] || c).join('');
export function ratio(log) {
  const diff = log - 0.23, abs = Math.abs(diff);
  if (abs < 0.08) return '기준 크기 (×1)';
  if (abs < 3.2) { const f = 10 ** abs, r = f >= 10 ? Math.round(f).toLocaleString('ko-KR') : f.toFixed(1); return diff > 0 ? `사람의 약 ${r}배` : `사람의 1/${r}`; }
  return diff > 0 ? `사람의 10${toSup(Math.round(abs))}배` : `사람의 10${toSup(-Math.round(abs))}배`;
}
/* 줄 세우기: 모두 실제 크기(m)로 한 줄에 놓고, 배율이 바뀌면 카메라가 그 줄을 따라 미끄러진다 */
export const SIZE = OBJECTS.map((o) => 10 ** o.log);
export const POS = [];
OBJECTS.forEach((o, i) => { const half = 0.5 * SIZE[i] * (o.ext || 1); if (!i) { POS.push(0); return; } const p = OBJECTS[i - 1]; POS.push(POS[i - 1] + 0.5 * SIZE[i - 1] * (p.ext || 1) + half + SIZE[i] * 0.12); });
export const AT = OBJECTS.map((o) => o.at ?? o.log);
export function cameraX(exp) {
  const last = OBJECTS.length - 1; if (exp <= AT[0]) return POS[0]; if (exp >= AT[last]) return POS[last];
  let a = 0; while (a < last && AT[a + 1] <= exp) a++;
  const span = AT[a + 1] - AT[a], t = (exp - AT[a]) / span;
  return POS[a] + (POS[a + 1] - POS[a]) * (10 ** (t * span) - 1) / (10 ** span - 1);
}
