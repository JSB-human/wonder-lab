// 수심 자료. 공개 기록과 대조한 값이며, 크기는 다 자란 개체의 보통 크기다.
export const MAX_D = 10935;
export const PX = 2; // 1m가 화면 2px
export const COLUMN = [
  { type: 'thing', d: 10, kind: '생물', name: '큰돌고래', size: '몸길이 2~4m', art: 'dolphin', fact: '바다 생물 대부분은 햇빛이 닿는 이 얕은 층에 삽니다. 바다 전체 부피로 보면 아주 얇은 껍질입니다.' },
  { type: 'note', d: 25, text: '빨간색이 먼저 사라졌습니다. 이 깊이에서 빨간 물체는 거의 검게 보입니다.' },
  { type: 'thing', d: 40, kind: '인간 한계', name: '레저 스쿠버 한계', size: '수압 5기압', art: 'diver', fact: '일반 스쿠버 자격으로 내려갈 수 있는 최대 깊이. 몸에 닿는 압력은 이미 지상의 5배입니다.' },
  { type: 'thing', d: 120, kind: '생물', name: '백상아리', size: '몸길이 4~6m', art: 'shark', fact: '주로 수면 가까이에서 사냥하지만, 1,000m 넘게 잠수한 기록도 있습니다.' },
  { type: 'zone', d: 200, zone: '중층대', title: '햇빛 1% · 중층대', desc: '해수면 빛의 99%가 사라졌습니다. 광합성은 여기서 멈춥니다.' },
  { type: 'thing', d: 214, kind: '인간 기록', name: '숨 참고 내려간 최고 기록', size: '2007년 · 헤르베르트 니치', art: 'freediver', fact: '공기통 없이 숨 한 번으로 내려간 깊이(노리밋 프리다이빙). 수압은 약 22기압입니다.' },
  { type: 'thing', d: 332, kind: '인간 기록', name: '스쿠버 최고 기록', size: '2014년 · 아메드 가브르', art: 'diver', fact: '내려가는 데 약 12분, 감압하며 올라오는 데 약 14시간이 걸렸습니다.' },
  { type: 'thing', d: 564, kind: '생물', name: '황제펭귄', size: '키 약 1.1m', art: 'penguin', fact: '새 중 가장 깊이 잠수합니다. 기록된 최대 깊이는 500m를 넘습니다.' },
  { type: 'thing', d: 900, kind: '생물', name: '대왕오징어', size: '몸길이 최대 약 13m', art: 'squid', fact: '눈 지름이 약 27cm로, 동물 가운데 가장 큰 축에 듭니다. 희미한 빛을 잡기 위해서입니다.' },
  { type: 'zone', d: 1000, zone: '점심해대', title: '완전한 어둠 · 점심해대', desc: '햇빛이 0이 됩니다. 여기부터 보이는 빛은 생물이 스스로 내는 빛뿐입니다.' },
  { type: 'thing', d: 1027, kind: '기계', name: '군용 잠수함 최대 기록', size: '1984년 · 소련 K-278', art: 'sub', fact: '대부분의 군용 잠수함은 수백 m까지만 내려갑니다. 이 깊이는 지금도 깨지지 않은 기록입니다.' },
  { type: 'thing', d: 1500, kind: '생물', name: '초롱아귀', size: '몸길이 약 20cm', art: 'angler', glow: [0.3, 0.33], fact: '이마의 낚싯대 끝에 사는 발광 세균으로 먹이를 꾀어냅니다. 탐조등을 꺼 보세요.' },
  { type: 'thing', d: 1800, kind: '생물', name: '아톨라 해파리', size: '지름 약 15cm', art: 'jelly', glow: [0.5, 0.45], fact: '공격받으면 몸 둘레로 파란 빛을 빙글빙글 돌립니다. 더 큰 포식자를 불러 자기를 노리는 놈을 쫓게 하는 경보라는 설명이 있습니다.' },
  { type: 'thing', d: 2000, kind: '생물', name: '향유고래 사냥 깊이', size: '몸길이 약 16m', art: 'sperm', fact: '숨 한 번에 1시간 넘게 잠수해 이 근처에서 오징어를 사냥합니다.' },
  { type: 'thing', d: 2500, kind: '지질', name: '심해 열수구', size: '분출 온도 최고 약 400°C', art: 'vent', fact: '햇빛 대신 화학 에너지로 사는 생태계. 엄청난 수압 때문에 400°C 물도 끓지 않습니다.' },
  { type: 'thing', d: 2992, kind: '생물', name: '민부리고래 잠수 기록', size: '포유류 최고 기록', art: 'beaked', fact: '포유류가 잠수한 가장 깊은 기록(2014년 측정). 2시간 넘게 숨을 참은 기록도 있습니다.' },
  { type: 'thing', d: 3200, kind: '생물', name: '덤보문어', size: '몸길이 약 20~30cm', art: 'dumbo', fact: '귀처럼 생긴 지느러미로 헤엄칩니다. 7,000m 근처에서도 발견된 적이 있습니다.' },
  { type: 'note', d: 3688, text: '바다의 평균 깊이를 지나는 중입니다. 지구 바다 대부분은 이 정도로 깊습니다.' },
  { type: 'thing', d: 3800, kind: '역사', landmark: true, name: '타이타닉호 잔해', size: '1912년 침몰 · 길이 269m', art: 'ship', fact: '1985년에야 발견되었습니다. 수압은 약 370기압입니다.' },
  { type: 'zone', d: 4000, zone: '심해저대', title: '심해저대', desc: '수온 2~4°C의 끝없이 평평한 바닥. 지구 표면의 절반 가까이가 이런 심해 평원입니다.' },
  { type: 'thing', d: 4800, kind: '생물', name: '바다돼지(해삼의 일종)', size: '몸길이 약 15cm', art: 'seapig', fact: '심해 바닥 진흙 속 유기물을 먹으며 수백 마리씩 떼 지어 걸어 다닙니다.' },
  { type: 'note', d: 5400, text: '아무것도 없어 보이죠. 실제로 심해의 대부분은 이렇게 비어 있습니다.' },
  { type: 'zone', d: 6000, zone: '초심해대', title: '초심해대', desc: '지하세계의 신 하데스에서 이름을 딴 구간. 해구 안쪽만 이 깊이까지 떨어집니다.' },
  { type: 'thing', d: 6500, kind: '기계', name: '신카이 6500', size: '일본 유인 잠수정', art: 'shinkai', fact: '이름 그대로 6,500m까지 내려가도록 설계된 유인 잠수정입니다.' },
  { type: 'note', d: 7300, text: '아직 3,600m 남았습니다.' },
  { type: 'thing', d: 8336, kind: '생물', name: '꼼치 (가장 깊은 물고기)', size: '2022년 촬영 · 몸길이 약 30cm', art: 'snailfish', fact: '물고기가 촬영된 가장 깊은 기록. 이보다 깊은 곳에서는 물고기가 수압을 견디기 어렵다고 봅니다.' },
  { type: 'note', d: 9500, text: '이 깊이까지 내려온 사람보다 달에 다녀온 사람을 찾기가 더 쉬웠던 시절이 있었습니다.' },
  { type: 'thing', d: 10600, kind: '생물', name: '크세노피오포어', size: '지름 최대 약 20cm · 단세포', art: 'xeno', fact: '거대한 단세포 생물. 해구 바닥 가까이에서도 발견됩니다.' },
  { type: 'thing', d: 10916, kind: '역사', landmark: true, name: '트리에스테호', size: '1960년 · 최초 도달', art: 'trieste', fact: '자크 피카르와 돈 월시가 처음으로 해구 바닥에 닿았습니다. 바닥에 머문 시간은 약 20분이었습니다.' }
];

// True-scale silhouettes. Towers hang upside down from the surface; Everest stands on the trench floor.
export const FIGURES = [
  { id: 'lotte', top: 0, bottom: 555, label: '롯데월드타워 555m를 거꾸로 매달면 여기까지', at: 'bottom', shape: 'tower', slot: 1 },
  { id: 'burj', top: 0, bottom: 828, label: '부르즈 할리파 828m는 여기까지', at: 'bottom', shape: 'tower', slot: 0 },
  { id: 'everest', top: MAX_D - 8849, bottom: MAX_D, label: '바닥에 에베레스트(8,849m)를 세우면 정상이 여기. 그 위로도 물이 2km 넘게 남습니다', at: 'top', shape: 'mountain', slot: 0 }
];

/* ---------- physics ---------- */
export const atm = (d) => 1 + d * 0.0979; // ≈1,070 atm at the bottom (measured values ~1,071–1,086 bar)
export const lightFrac = (d) => Math.exp(-0.023 * d); // ~1% at 200 m
export function temperature(d) {
  if (d < 50) return 20;
  if (d < 1000) return 4 + 16 * Math.exp(-(d - 50) / 180);
  if (d < 4000) return 4 - ((d - 1000) / 3000) * 2.2;
  if (d < 6000) return 1.8 - ((d - 4000) / 2000) * 0.3;
  return 1.5 + ((d - 6000) / (MAX_D - 6000)) * 1.0; // slight rise in trenches from adiabatic heating
}
export function zoneName(d) {
  if (d <= 0) return '해수면';
  if (d < 200) return '표층대';
  if (d < 1000) return '중층대';
  if (d < 4000) return '점심해대';
  if (d < 6000) return '심해저대';
  return '초심해대';
}
export function fmtLight(d) {
  const f = lightFrac(d) * 100;
  if (d >= 1000) return '0%';
  if (f >= 1) return `${f.toFixed(f >= 10 ? 0 : 1)}%`;
  const exp = Math.floor(Math.log10(f));
  const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  return `10${String(exp).split('').map((c) => sup[c]).join('')}%`;
}


